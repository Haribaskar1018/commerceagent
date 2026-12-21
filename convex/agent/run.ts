"use node";

import { v } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { Browserbase } from "@browserbasehq/sdk";
import { browserbase, Stagehand } from "@browserbasehq/stagehand";
import { z } from "zod";
import {
  buildSearchQuery,
  buildSummary,
  extractBudget,
  rankProducts,
  wantsCart,
  type ExtractedProduct,
  type RankedProduct,
} from "./flipkart";
import { researchShortlist } from "./research";
import { createNvidiaGenerate } from "./llm";

/**
 * The Flipkart agent loop.
 *
 * Runs in the Node runtime because Stagehand and the Browserbase SDK are Node
 * packages. The action is scheduled by `runs.start` so it survives the tab
 * closing. Every terminal path closes the browser and either saves results or
 * records the failure.
 */

const AGENT_BUDGET_MS = 4 * 60 * 1000;
const TAKEOVER_BUDGET_MS = 5 * 60 * 1000;
/** Local Chrome is on the user's desk, not a metered cloud session. */
const LOCAL_TAKEOVER_BUDGET_MS = 10 * 60 * 1000;
const MAX_PRODUCTS = 40;
const LLM_TIMEOUT_MS = 45_000;

type StepType =
  | "navigate"
  | "search"
  | "extract"
  | "click"
  | "type"
  | "screenshot"
  | "human_takeover"
  | "done";

class AgentError extends Error {
  code: string;

  constructor(code: string, message?: string) {
    super(message ?? code);
    this.name = "AgentError";
    this.code = code;
  }
}

type DoneProduct = {
  externalId: string;
  title: string;
  price: number;
  mrp?: number;
  imageUrl?: string;
  productUrl: string;
  rating?: number;
  reviewCount?: number;
  sponsored?: boolean;
  rank?: number;
  rationale?: string;
  features?: string[];
  specs?: string[];
  recommended?: boolean;
  cartOutcome?: CartOutcome;
};

type CartOutcome = "added" | "already-in-cart" | "buy-now-only" | "failed";

export type Llm = { generate: ReturnType<typeof createNvidiaGenerate> } | null;

/**
 * The browser loop is shared by the cloud action (Browserbase) and the local
 * runner (Chrome on the user's machine). Each host supplies its own transport,
 * browser launch, and persistence callbacks.
 */
export type AgentDeps = {
  load: () => Promise<{
    run: Doc<"runs">;
    conversation: Doc<"conversations">;
  } | null>;
  ensureRetailer: () => Promise<Id<"retailers">>;
  launch: (retailerId: Id<"retailers">, llm: Llm) => Promise<{
    browser: { close: () => Promise<void> };
    stagehand: Stagehand;
    page: NonNullable<Page>;
    readySummary: string;
  }>;
  step: (args: {
    index: number;
    type: StepType;
    summary: string;
    durationMs?: number;
  }) => Promise<void>;
  flags: () => Promise<{
    status: string;
    cancelRequestedAt: number | null;
    resumeRequestedAt: number | null;
  } | null>;
  beginTakeover: () => Promise<void>;
  endTakeover: () => Promise<void>;
  markDone: (args: {
    retailerId: Id<"retailers">;
    products: DoneProduct[];
    message: string;
    stepCount: number;
    costEstimate?: number;
  }) => Promise<void>;
  fail: (args: {
    status: "failed" | "cancelled";
    errorCode: string;
    message: string;
  }) => Promise<void>;
  /**
   * Local runs leave Chrome open after a successful finish so the shopper can
   * review the cart and pay. Cloud runs always release the Browserbase session.
   */
  keepBrowserOpen?: boolean;
};

export async function runAgent(deps: AgentDeps): Promise<void> {
    const loaded = await deps.load();
    if (!loaded) return;

    let deadline = Date.now() + AGENT_BUDGET_MS;
    let stepIndex = 0;
    let browser: { close: () => Promise<void> } | null = null;
    let stagehand: Stagehand | null = null;
    let completed = false;

    const step = async (
      type: StepType,
      summary: string,
      startedAt?: number
    ) => {
      const durationMs =
        startedAt === undefined ? undefined : Date.now() - startedAt;
      await deps.step({
        index: stepIndex++,
        type,
        summary,
        ...(durationMs === undefined ? {} : { durationMs }),
      });
    };

    const flags = async () => {
      return await deps.flags();
    };

    const assertLive = async () => {
      const current = await flags();
      if (
        !current ||
        current.cancelRequestedAt ||
        current.status === "cancelled" ||
        current.status === "failed" ||
        current.status === "done"
      ) {
        throw new AgentError("CANCELLED", "Run cancelled.");
      }
      if (Date.now() > deadline) {
        throw new AgentError("RUN_TIMEOUT", "Run budget exhausted.");
      }
    };

    const takeoverBudgetMs =
      loaded.run.runner === "local"
        ? LOCAL_TAKEOVER_BUDGET_MS
        : TAKEOVER_BUDGET_MS;

    const waitForHuman = async (page: NonNullable<Page>) => {
      await step(
        "human_takeover",
        "Flipkart needs you to log in once. Use the browser, then press Resume agent — later runs will remember this session."
      );
      const takeoverStarted = Date.now();
      await deps.beginTakeover();

      while (Date.now() - takeoverStarted < takeoverBudgetMs) {
        const current = await flags();
        if (
          !current ||
          current.cancelRequestedAt ||
          current.status === "cancelled" ||
          current.status === "failed" ||
          current.status === "done"
        ) {
          throw new AgentError("CANCELLED", "Run cancelled.");
        }
        if (current.resumeRequestedAt) {
          await deps.endTakeover();
          await page.waitForTimeout(1200);
          // Human time should not eat the agent's own four-minute budget.
          deadline += Date.now() - takeoverStarted;
          return;
        }
        await sleep(2000);
      }

      throw new AgentError(
        "TAKEOVER_TIMEOUT",
        "Timed out waiting for the human takeover."
      );
    };

    try {
      await assertLive();

      const retailerId = await deps.ensureRetailer();

      const nvidiaKey = process.env.NVIDIA_API_KEY;
      const llm: Llm = nvidiaKey
        ? {
            generate: createNvidiaGenerate({
              apiKey: nvidiaKey,
              model: process.env.NVIDIA_MODEL,
            }),
          }
        : null;

      const launchStarted = Date.now();
      await step("navigate", "Opening the browser");
      const launched = await deps.launch(retailerId, llm);
      browser = launched.browser;
      stagehand = launched.stagehand;
      const page = launched.page;

      const addProductToCart = async (
        product: RankedProduct
      ): Promise<CartOutcome> => {
        // Flipkart queues product pages for anonymous cloud sessions, but the
        // search page still loads. Log in from there first; the persistent
        // context then carries the session into later runs.
        if (!(await isLoggedIn(page))) {
          if (await openLogin(page)) {
            await page.waitForTimeout(1500);
            await waitForHuman(page);
          }
        }

        await page.goto(product.productUrl, {
          waitUntil: "domcontentloaded",
          timeout: 45_000,
        });
        await page.waitForTimeout(1800);
        if (!(await clearBusyGate(page))) return "failed";

        // Login can redirect away from the product page. Bring the agent back
        // before trying the cart button again.
        const returnToProduct = async () => {
          if (!(await page.url()).includes("/p/")) {
            await page.goto(product.productUrl, {
              waitUntil: "domcontentloaded",
              timeout: 45_000,
            });
            await page.waitForTimeout(2000);
          }
          return await clearBusyGate(page);
        };

        if (await hasLoginWall(page)) {
          await waitForHuman(page);
          if (!(await returnToProduct())) return "failed";
        }

        // Some listings only expose "Buy now". Clicking it would start
        // checkout, which the agent must never do. Detect that shape early so
        // the run explains it instead of waiting for a button that is absent.
        if ((await readBuyBox(page)) === "buy-now") {
          return (await isProductInCart(page, product))
            ? "already-in-cart"
            : "buy-now-only";
        }

        let added = await clickAddToCart(page);
        if (!added && llm && stagehand) {
          added = await addToCartWithLlm(stagehand, page);
        }
        if (!added && (await hasLoginWall(page))) {
          await waitForHuman(page);
          if (!(await returnToProduct())) return "failed";
          added = await clickAddToCart(page);
          if (!added && llm && stagehand) {
            added = await addToCartWithLlm(stagehand, page);
          }
        }
        if (added) return "added";

        // The confirmation toast can be missed even when the cart did update,
        // and a product already in the cart refuses a second add.
        if (await isProductInCart(page, product)) return "already-in-cart";
        return "failed";
      };

      await step("navigate", launched.readySummary, launchStarted);
      console.log("[agent] browser ready", loaded.run._id);

      const searchQuery = buildSearchQuery(loaded.run.prompt);
      const budget = extractBudget(loaded.run.prompt);
      const searchUrl = `https://www.flipkart.com/search?q=${encodeURIComponent(
        searchQuery
      )}`;

      await assertLive();
      const searchStarted = Date.now();
      console.log("[agent] searching", loaded.run._id, searchUrl);
      const response = await page.goto(searchUrl, {
        waitUntil: "domcontentloaded",
        timeout: 45_000,
      });
      console.log("[agent] search loaded", loaded.run._id, response?.status());
      if (!response || response.status() >= 500) {
        throw new AgentError("FLIPKART_DOWN", "Flipkart did not respond.");
      }
      await page.waitForTimeout(2500);
      await clearBusyGate(page);
      await step(
        "search",
        `Searched Flipkart for “${searchQuery}”`,
        searchStarted
      );

      // Flipkart often redirects once more after the first paint. Let the
      // document settle before evaluating, otherwise Playwright can throw
      // "Execution context was destroyed" and the whole run fails.
      await page.waitForLoadState("domcontentloaded", 10_000).catch(() => {});
      await page.waitForTimeout(1000);

      let bodyText = "";
      try {
        bodyText = await page.evaluate(() =>
          document.body.innerText.slice(0, 5000)
        );
      } catch {
        // The next extraction retry will wait for the new document.
      }
      if (await isBusyGate(page)) {
        throw new AgentError(
          "FLIPKART_BUSY",
          "Flipkart is rate-limiting this browser."
        );
      }
      if (looksBlocked(bodyText)) {
        throw new AgentError(
          "BLOCKED",
          "Flipkart returned a bot challenge."
        );
      }

      await assertLive();
      const extractStarted = Date.now();
      const rawProducts = await readProductCards(page);
      let products = normalizeProducts(rawProducts);
      await step(
        "extract",
        `Read ${products.length} product card${products.length === 1 ? "" : "s"}`,
        extractStarted
      );

      if (products.length === 0 && llm && stagehand) {
        const recovered = await extractProductsWithLlm(stagehand);
        if (recovered.length > 0) {
          products = normalizeProducts(recovered);
          await step(
            "extract",
            `Recovered ${products.length} product card${products.length === 1 ? "" : "s"} with the model`
          );
        }
      }

      if (products.length === 0) {
        if (await isBusyGate(page)) {
          throw new AgentError(
            "FLIPKART_BUSY",
            "Flipkart is rate-limiting this browser."
          );
        }
        throw new AgentError(
          "NO_PRODUCTS",
          "No product cards could be read from the search page."
        );
      }

      const ranked = rankProducts(products, budget, 4, searchQuery);

      // Deep research: read highlights and the specifications table from each
      // shortlisted product page. Search cards only carry price and social
      // proof, so this is what makes the comparison substantive.
      await assertLive();
      await step(
        "extract",
        `Opening the top ${ranked.length} listings to read features and specs`
      );

      const pageResearch = new Map<
        string,
        { highlights: string[]; specs: string[] }
      >();
      for (const product of ranked) {
        await assertLive();
        const started = Date.now();
        const detail = await readProductResearch(page, product);
        pageResearch.set(product.externalId, detail);
        const lineCount = detail.highlights.length + detail.specs.length;
        await step(
          "extract",
          lineCount > 0
            ? `Read ${lineCount} feature/spec line${
                lineCount === 1 ? "" : "s"
              } for ${shortTitle(product.title)}`
            : `No spec panel for ${shortTitle(
                product.title
              )}; keeping the search-page data`,
          started
        );
      }

      const withSpecs: RankedProduct[] = ranked.map((product) => {
        const detail = pageResearch.get(product.externalId);
        return {
          ...product,
          highlights: detail?.highlights ?? [],
          specs: detail?.specs ?? [],
        };
      });

      await assertLive();
      const compareStarted = Date.now();
      await step("extract", "Comparing the four options against your request");
      const research = await researchShortlist(
        llm,
        loaded.run.prompt,
        withSpecs
      );
      await step(
        "extract",
        research
          ? "Wrote features, verdicts and two recommendations"
          : llm
            ? "Keeping the rule-based comparison"
            : "Model comparison is off; keeping the rule-based comparison",
        compareStarted
      );

      const shortlist: RankedProduct[] = withSpecs.map((product) => {
        const detail = research?.options.get(product.externalId);
        const fallbackFeatures = Array.from(
          new Set([...(product.highlights ?? []), ...(product.specs ?? [])])
        );
        return {
          ...product,
          features: (detail?.features.length
            ? detail.features
            : fallbackFeatures
          ).slice(0, 5),
          rationale: detail?.verdict ?? product.rationale,
          recommended:
            product.externalId === research?.topPickId ||
            product.externalId === research?.runnerUpId ||
            (!research && product.rank <= 2),
        };
      });

      // The model's two picks should lead the list, so the badges, the numbered
      // comparison and the cart all agree on which options are first and second.
      const orderedShortlist: RankedProduct[] = research
        ? [
            ...shortlist.filter(
              (product) => product.externalId === research.topPickId
            ),
            ...shortlist.filter(
              (product) => product.externalId === research.runnerUpId
            ),
            ...shortlist.filter(
              (product) =>
                product.externalId !== research.topPickId &&
                product.externalId !== research.runnerUpId
            ),
          ].map((product, index) => ({ ...product, rank: index + 1 }))
        : shortlist;

      const cart = {
        requested: wantsCart(loaded.run.prompt),
        added: [] as string[],
        alreadyInCart: [] as string[],
        unavailable: [] as {
          title: string;
          reason: "buy-now-only" | "failed";
        }[],
        attempted: 0,
      };
      // The per-product outcome powers the cart badges on the shortlist. It is
      // kept beside the summary so both agree on what happened to each pick.
      const cartOutcomes = new Map<string, CartOutcome>();

      if (cart.requested) {
        const marked = orderedShortlist.filter(
          (product) => product.recommended
        );
        const targets = (
          marked.length === 2 ? marked : orderedShortlist.slice(0, 2)
        ).slice(0, 2);
        cart.attempted = targets.length;

        for (const target of targets) {
          await assertLive();
          await step(
            "click",
            `Adding ${shortTitle(target.title)} to your Flipkart cart`
          );
          const outcome = await addProductToCart(target);
          cartOutcomes.set(target.externalId, outcome);
          if (outcome === "added") {
            cart.added.push(target.title);
            await step(
              "click",
              `Added ${shortTitle(target.title)} to the cart`
            );
          } else if (outcome === "already-in-cart") {
            cart.alreadyInCart.push(target.title);
            await step(
              "click",
              `${shortTitle(target.title)} is already in your cart`
            );
          } else if (outcome === "buy-now-only") {
            cart.unavailable.push({
              title: target.title,
              reason: "buy-now-only",
            });
            await step(
              "click",
              `Flipkart only offers Buy now for ${shortTitle(target.title)}, so it can't be carted`
            );
          } else {
            cart.unavailable.push({
              title: target.title,
              reason: "failed",
            });
            await step(
              "click",
              `Could not add ${shortTitle(target.title)} automatically`
            );
          }
        }
      }

      const message = buildSummary({
        searchQuery,
        budget,
        totalFound: products.length,
        ranked: orderedShortlist,
        cart,
      });

      await step("done", "Run complete");
      await deps.markDone({
        retailerId,
        products: orderedShortlist.map((product) => ({
          externalId: product.externalId,
          title: product.title,
          price: product.price,
          mrp: product.mrp,
          imageUrl: product.imageUrl,
          productUrl: product.productUrl,
          rating: product.rating,
          reviewCount: product.reviewCount,
          sponsored: product.sponsored,
          rank: product.rank,
          rationale: product.rationale,
          features: product.features,
          specs: product.specs,
          recommended: product.recommended,
          cartOutcome: cartOutcomes.get(product.externalId),
        })),
        message,
        stepCount: stepIndex,
        costEstimate: 0,
      });
      completed = true;
    } catch (error) {
      console.error("[agent] run failed", loaded.run._id, error);
      const code = error instanceof AgentError ? error.code : "RUN_FAILED";
      const cancelled = code === "CANCELLED";
      await deps
        .fail({
          status: cancelled ? "cancelled" : "failed",
          errorCode: code,
          message: failureMessage(code),
        })
        .catch(() => {
          // The watchdog or a cancellation already closed the run.
        });
    } finally {
      if (!(deps.keepBrowserOpen && completed)) {
        await stagehand?.close().catch(() => {});
        await browser?.close().catch(() => {});
      }
    }
}

export const execute = internalAction({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const loaded = await ctx.runQuery(internal.runs.loadForAgent, { runId });
    if (!loaded || loaded.run.status !== "queued") return;

    const started = await ctx.runMutation(internal.runs.markRunning, { runId });
    if (!started) return;

    const step = async (args: {
      index: number;
      type: StepType;
      summary: string;
      durationMs?: number;
    }) => {
      await ctx.runMutation(internal.runs.addStep, { runId, ...args });
    };

    await runAgent({
      load: async () => loaded,
      ensureRetailer: async () =>
        await ctx.runMutation(internal.retailers.ensureFlipkart, {}),
      step,
      flags: async () => await ctx.runQuery(internal.runs.agentFlags, { runId }),
      beginTakeover: async () => {
        await ctx.runMutation(internal.runs.beginTakeover, { runId });
      },
      endTakeover: async () => {
        await ctx.runMutation(internal.runs.endTakeover, { runId });
      },
      launch: async (retailerId, llm) => {
        const apiKey = process.env.BROWSERBASE_API_KEY;
        const extensionId = process.env.BROWSERBASE_STAGEHAND_EXTENSION_ID;
        if (!apiKey || !extensionId) {
          throw new AgentError(
            "BROWSER_NOT_CONFIGURED",
            "Browser credentials are missing."
          );
        }

        const region =
          (
            [
              "ap-southeast-1",
              "us-west-2",
              "us-east-1",
              "eu-central-1",
            ] as const
          ).find((candidate) => candidate === process.env.BROWSERBASE_REGION) ??
          "ap-southeast-1";

        const bb = new Browserbase({ apiKey });
        const existingContext = await ctx.runQuery(internal.contexts.get, {
          userId: loaded.run.userId,
          retailerId,
        });

        let contextId = existingContext?.providerContextId;
        let contextIsNew = false;

        if (contextId) {
          await ctx.runMutation(internal.contexts.touch, {
            userId: loaded.run.userId,
            retailerId,
          });
        } else {
          const created = await bb.contexts.create({
            name: `flipkart-${loaded.run.userId}-${Date.now()}`,
          });
          contextId = created.id;
          contextIsNew = true;
          await ctx.runMutation(internal.contexts.save, {
            userId: loaded.run.userId,
            retailerId,
            providerContextId: contextId,
          });
        }

        if (!contextId) {
          throw new AgentError(
            "BROWSER_FAILED",
            "Could not create a browser context."
          );
        }

        const launchBrowser = async (id: string) =>
          await browserbase.launch({
            apiKey,
            // Uploaded once with `spike/bb-upload-extension.mjs`. Convex cannot
            // load the Stagehand extension zip from its bundle at runtime.
            extensionId,
            region,
            browserSettings: {
              // `persist: true` writes cookies back to the context when the
              // session ends, so a Flipkart login survives to the next run.
              context: { id, persist: true },
              viewport: { width: 1366, height: 900 },
              blockAds: true,
              recordSession: false,
            },
          });

        let browser: Awaited<ReturnType<typeof launchBrowser>>;
        try {
          browser = await launchBrowser(contextId);
        } catch (error) {
          if (contextIsNew) throw error;
          console.warn(
            "[agent] saved context failed, recreating",
            runId,
            error
          );
          await ctx.runMutation(internal.contexts.clear, {
            userId: loaded.run.userId,
            retailerId,
          });
          const created = await bb.contexts.create({
            name: `flipkart-${loaded.run.userId}-${Date.now()}`,
          });
          contextId = created.id;
          await ctx.runMutation(internal.contexts.save, {
            userId: loaded.run.userId,
            retailerId,
            providerContextId: contextId,
          });
          browser = await launchBrowser(contextId);
        }

        try {
          const sessionId = browser.sessionId;
          if (!sessionId) {
            throw new AgentError(
              "BROWSER_FAILED",
              "Browserbase returned no session."
            );
          }

          const debug = await bb.sessions.debug(sessionId, { expiresIn: 900 });
          await ctx.runMutation(internal.runs.attachBrowser, {
            runId,
            providerSessionId: sessionId,
            liveViewUrl: debug.debuggerFullscreenUrl,
          });

          const stagehand = await Stagehand.create({
            browser,
            ...(llm ? { model: llm } : {}),
          });
          const page = await getPage(stagehand);
          if (!page) {
            throw new AgentError("BROWSER_FAILED", "No active page.");
          }

          return {
            browser,
            stagehand,
            page,
            readySummary: "Browser ready — live view is open",
          };
        } catch (error) {
          await browser.close().catch(() => {});
          throw error;
        }
      },
      markDone: async (args) => {
        await ctx.runMutation(internal.runs.markDone, { runId, ...args });
      },
      fail: async (args) => {
        await ctx.runMutation(internal.runs.fail, { runId, ...args });
      },
    });
  },
});

type Page = Awaited<ReturnType<typeof getPage>>;

async function getPage(stagehand: Stagehand): Promise<
  Awaited<ReturnType<Stagehand["browser"]["context"]["activePage"]>>
> {
  return await stagehand.browser.context.activePage();
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function looksBlocked(text: string) {
  return /access denied|unusual traffic|verify (?:that )?you are (?:a )?human|captcha|are you a robot/i.test(
    text
  );
}

/**
 * Flipkart's header shows a "Login" link only for anonymous sessions. Cart
 * runs use this to log in from the search page, which is not behind the
 * product-page queue, before opening the item.
 */
async function isLoggedIn(page: NonNullable<Page>) {
  try {
    return await page.evaluate(() => {
      const login = Array.from(
        document.querySelectorAll("a, div, span")
      ).find(
        (element) =>
          element.children.length === 0 &&
          /^login$/i.test((element.textContent || "").trim())
      );
      return !login;
    });
  } catch {
    return false;
  }
}

async function openLogin(page: NonNullable<Page>) {
  try {
    return await page.evaluate(() => {
      const login = Array.from(
        document.querySelectorAll("a, div, span")
      ).find(
        (element) =>
          element.children.length === 0 &&
          /^login$/i.test((element.textContent || "").trim())
      );
      if (!login) return false;
      (login as HTMLElement).click();
      return true;
    });
  } catch {
    return false;
  }
}

/**
 * Flipkart's login modal is the only reliable login signal we need. Inputs are
 * not present on the page otherwise.
 */
async function hasLoginWall(page: NonNullable<Page>) {
  try {
    return await page.evaluate(() => {
      const inputs = Array.from(
        document.querySelectorAll<HTMLInputElement>("input")
      );
      const visible = inputs.find((input) => {
        const placeholder = (input.placeholder || "").toLowerCase();
        if (
          !placeholder.includes("email") &&
          !placeholder.includes("mobile") &&
          !placeholder.includes("otp")
        ) {
          return false;
        }
        const rect = input.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      return Boolean(visible);
    });
  } catch {
    // A navigation between the check and the evaluate is not a login wall.
    return false;
  }
}

/**
 * Flipkart occasionally serves a queue page ("all of India is here") instead of
 * results. It has a Retry Now button and no product links.
 */
async function isBusyGate(page: NonNullable<Page>) {
  try {
    return await page.evaluate(() => {
      const text = document.body.innerText;
      if (
        !/retry now|all of india is here|offers are worth the wait/i.test(text)
      ) {
        return false;
      }
      return !document.querySelector('a[href*="/p/"]');
    });
  } catch {
    return false;
  }
}

async function clearBusyGate(page: NonNullable<Page>) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (!(await isBusyGate(page))) return true;
    // Flipkart disables the retry button while it counts down ("Retry in 3s").
    await page.waitForTimeout(4000);
    let clicked = false;
    try {
      clicked = await page.evaluate(() => {
        const button = Array.from(document.querySelectorAll("button")).find(
          (candidate) =>
            /retry/i.test(candidate.textContent || "") &&
            !(candidate as HTMLButtonElement).disabled
        );
        if (button) {
          (button as HTMLElement).click();
          return true;
        }
        // The queue page also renders its retry CTA as a styled div.
        const leaf = Array.from(document.querySelectorAll("div, span, a")).find(
          (element) =>
            element.children.length === 0 &&
            /^retry now$/i.test((element.textContent || "").trim())
        );
        if (!leaf) return false;
        (leaf as HTMLElement).click();
        return true;
      });
    } catch {
      clicked = false;
    }
    if (!clicked) continue;
    await page.waitForTimeout(3000);
  }
  return !(await isBusyGate(page));
}

async function readCartCount(page: NonNullable<Page>): Promise<number | null> {
  try {
    return await page.evaluate(() => {
      const link = document.querySelector(
        'a[title="Cart"][href*="viewcart"]'
      );
      const match = (link?.textContent || "").match(/\d+/);
      return match ? Number(match[0]) : null;
    });
  } catch {
    return null;
  }
}

/**
 * Waits for the buy box to render and reports whether it offers a cart action.
 * A "Buy now"-only page is handled separately: the agent must never start
 * checkout, and the model fallback would otherwise waste time looking for a
 * button that does not exist.
 */
async function readBuyBox(
  page: NonNullable<Page>
): Promise<"cart" | "buy-now" | "none"> {
  const deadline = Date.now() + 12_000;
  let sawBuyNow = false;
  while (Date.now() < deadline) {
    try {
      const state = await page.evaluate(() => {
        const elements = Array.from(
          document.querySelectorAll<HTMLElement>("button, div, span, a")
        );
        const hasCart = elements.some((element) => {
          const rect = element.getBoundingClientRect();
          return (
            (element.children.length === 0 || element.tagName === "BUTTON") &&
            rect.width > 0 &&
            rect.height > 0 &&
            /^add to cart$/i.test((element.textContent || "").trim())
          );
        });
        if (hasCart) return "cart";
        const hasBuyNow = elements.some((element) => {
          const rect = element.getBoundingClientRect();
          return (
            (element.children.length === 0 || element.tagName === "BUTTON") &&
            rect.width > 0 &&
            rect.height > 0 &&
            /^buy now$/i.test((element.textContent || "").trim())
          );
        });
        return hasBuyNow ? "buy-now" : "none";
      });
      if (state === "cart") return "cart";
      if (state === "buy-now") sawBuyNow = true;
    } catch {
      // A redirect between the check and the evaluate is harmless; poll again.
    }
    await page.waitForTimeout(500);
  }
  return sawBuyNow ? "buy-now" : "none";
}

/**
 * Opens the cart and looks for this exact listing. Flipkart's cart rows expose
 * the product title as text, not a link, so the title is the only reliable
 * signal. A long-prefix match tolerates the short suffix Flipkart sometimes
 * appends ("Headset") without matching unrelated recommendations.
 */
async function isProductInCart(
  page: NonNullable<Page>,
  product: RankedProduct
) {
  try {
    await page.goto("https://www.flipkart.com/viewcart", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    const needles = cartNeedles(product.title);
    if (needles.length === 0) return false;

    // The cart shell renders before its rows. Poll instead of guessing how long
    // the session's cart takes to hydrate.
    const deadline = Date.now() + 10_000;
    while (Date.now() < deadline) {
      if (await hasLoginWall(page)) return false;
      const found = await page.evaluate((values) => {
        const haystack = (document.body.innerText || "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        return values.some(
          (value) => value.length >= 24 && haystack.includes(value)
        );
      }, needles);
      if (found) return true;
      await page.waitForTimeout(500);
    }
    return false;
  } catch {
    return false;
  }
}

/** Normalizes a title for the cart page's plain-text listing. */
function cartNeedles(title: string) {
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  const full = normalize(title);
  if (!full) return [];
  const prefix = full.slice(0, 70).trim();
  return prefix.length < full.length && prefix.length >= 24
    ? [full, prefix]
    : [full];
}

/**
 * The confirmation toast is short-lived and the button does not always flip to
 * "Go to cart". The header cart badge is the most reliable signal, so compare
 * it with the count captured before the click.
 */
async function confirmCartChange(
  page: NonNullable<Page>,
  cartBefore: number | null
) {
  for (let attempt = 0; attempt < 10; attempt++) {
    await page.waitForTimeout(1000);
    try {
      const confirmed = await page.evaluate(() => {
        const text = document.body.innerText.slice(0, 6000);
        return /added to cart|go to cart|item added|item\(s\) added/i.test(text);
      });
      if (confirmed) return true;

      if (cartBefore !== null) {
        const cartAfter = await readCartCount(page);
        if (cartAfter !== null && cartAfter > cartBefore) return true;
      }
    } catch {
      // A login redirect can destroy the execution context; the caller
      // re-checks for a login wall and returns to the product page.
    }
  }
  return false;
}

async function clickAddToCart(page: NonNullable<Page>) {
  let clicked = false;
  const cartBefore = await readCartCount(page);
  // The buy box is client-rendered and can appear well after DOMContentLoaded.
  const deadline = Date.now() + 20_000;
  while (!clicked && Date.now() < deadline) {
    try {
      clicked = await page.evaluate(() => {
        const button = Array.from(document.querySelectorAll("button")).find(
          (candidate) =>
            /add to cart/i.test(candidate.textContent || "") &&
            candidate.getBoundingClientRect().width > 0
        );
        if (button) {
          (button as HTMLElement).click();
          return true;
        }

        // Flipkart's newer buy box renders the CTA as a styled div, not a
        // button. Click the text leaf so the event bubbles to its React handler.
        const cta = Array.from(document.querySelectorAll("div, span, a"))
          .filter((element) => element.children.length === 0)
          .find((element) => {
            const rect = element.getBoundingClientRect();
            return (
              rect.width > 0 &&
              rect.height > 0 &&
              /^add to cart$/i.test((element.textContent || "").trim())
            );
          });
        if (!cta) return false;
        (cta as HTMLElement).click();
        return true;
      });
    } catch {
      clicked = false;
    }
    if (!clicked) await page.waitForTimeout(500);
  }
  if (!clicked) return false;

  // The confirmation toast is short-lived and the button does not always flip
  // to "Go to cart". The header cart badge is the most reliable signal, so
  // compare it with the count captured before the click.
  return await confirmCartChange(page, cartBefore);
}

/**
 * DOM extraction is fast and exact, so it runs first. The model is only a
 * fallback for markup changes that the selectors miss.
 */
const llmProductSchema = z.object({
  products: z
    .array(
      z.object({
        title: z.string(),
        price: z.number(),
        productUrl: z.string(),
        imageUrl: z.string().optional(),
        rating: z.number().optional(),
        reviewCount: z.number().optional(),
      })
    )
    .max(MAX_PRODUCTS),
});

async function extractProductsWithLlm(stagehand: Stagehand) {
  try {
    const { data } = await stagehand.extract(
      "Extract every product card from this Flipkart search results page. For each one return the full product title, the current selling price in rupees as a number, the absolute product URL, the image URL, the rating out of 5, and the number of ratings or reviews. Never invent a product.",
      llmProductSchema,
      { timeout: LLM_TIMEOUT_MS }
    );

    return data.products.flatMap((product) => {
      if (!Number.isFinite(product.price) || product.price <= 0) return [];
      let url = product.productUrl;
      try {
        url = new URL(product.productUrl, "https://www.flipkart.com").toString();
      } catch {
        return [];
      }
      const match = url.match(/\/p\/([^?/#]+)/);
      if (!match) return [];
      return [
        {
          externalId: match[1],
          title: product.title,
          price: product.price,
          productUrl: url,
          ...(product.imageUrl ? { imageUrl: product.imageUrl } : {}),
          ...(product.rating === undefined ? {} : { rating: product.rating }),
          ...(product.reviewCount === undefined
            ? {}
            : { reviewCount: product.reviewCount }),
        },
      ];
    });
  } catch (error) {
    console.warn("[agent] LLM product extraction failed", error);
    return [];
  }
}

/**
 * A model-driven click is slower than the DOM path, so it only runs after the
 * selector click fails. It is instructed not to attempt a login: OTP entry
 * always stays with the human in the live view.
 */
async function addToCartWithLlm(
  stagehand: Stagehand,
  page: NonNullable<Page>
) {
  try {
    const cartBefore = await readCartCount(page);
    const result = await stagehand.act(
      "On this Flipkart product page, click the 'Add to cart' button. Never click 'Buy now', never proceed to checkout, and never place an order. If a login or OTP dialog is blocking the page, do not attempt to sign in or enter a phone number; stop and report that login is required.",
      { timeout: LLM_TIMEOUT_MS }
    );
    if (!result.data.success) return false;

    // Defensive check: if the model ever clicked through toward checkout, stop
    // and let the caller report a failure instead of continuing the run there.
    const url = await page.url();
    if (/checkout|payment|order-confirm/i.test(url)) {
      console.warn("[agent] LLM fallback left the product page", url);
      return false;
    }
    await page.waitForTimeout(1500);
    return await confirmCartChange(page, cartBefore);
  } catch (error) {
    console.warn("[agent] LLM add-to-cart failed", error);
    return false;
  }
}

/**
 * Flipkart sometimes replaces the document between the search step and the
 * first read. Retry a few times so a redirect does not fail the run.
 */
async function readProductCards(page: NonNullable<Page>) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await page.waitForLoadState("domcontentloaded", 10_000).catch(() => {});
      return await page.evaluate(extractProductCards, {
        limit: MAX_PRODUCTS,
      });
    } catch (error) {
      lastError = error;
      if (attempt < 2) await page.waitForTimeout(1500);
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new Error("Could not read product cards.");
}

/**
 * Runs inside the browser. Keep this function self-contained: Playwright
 * serializes its source, so it cannot close over anything in this module.
 *
 * Convex bundles with `keepNames`, which injects name-preserving helper calls
 * into nested named functions and named arrow constants. Those helpers do not
 * exist in the page, so never declare a named function or named arrow inside a
 * function that is passed to `page.evaluate`.
 */
function extractProductCards({ limit }: { limit: number }) {
  const seen = new Set<string>();
  const items: ExtractedProduct[] = [];
  const anchors = Array.from(
    document.querySelectorAll<HTMLAnchorElement>('a[href*="/p/"]')
  );

  for (const anchor of anchors) {
    const href = anchor.getAttribute("href") || "";
    const match = href.match(/\/p\/([^?/#]+)/);
    if (!match) continue;
    const externalId = match[1];
    if (seen.has(externalId)) continue;

    const card = anchor.closest("[data-id]") as HTMLElement | null;
    if (!card) continue;

    const text = (card.innerText || "").replace(/\s+/g, " ").trim();
    if (text.length < 10) continue;

    // Price leaves are separate elements on Flipkart, e.g. "₹699" and
    // "₹2,999". Reading leaf text avoids "₹2,99976% off" being parsed as one
    // giant number.
    const leafTexts = Array.from(card.querySelectorAll("*"))
      .filter((element) => element.children.length === 0)
      .map((element) => (element.textContent || "").replace(/\s+/g, " ").trim());
    const priceLeaves = leafTexts
      .map((leaf) => leaf.match(/^₹\s?([\d,]+)$/))
      .filter((match): match is RegExpMatchArray => match !== null)
      .map((match) => Number(match[1].replace(/,/g, "")))
      .filter((value) => Number.isFinite(value) && value > 0);

    let price = priceLeaves[0];
    if (price === undefined) {
      const fallback = text.match(/₹\s?([\d,]+)(?=₹|\s|%|$)/);
      if (!fallback) continue;
      price = Number(fallback[1].replace(/,/g, ""));
    }
    if (!Number.isFinite(price) || price <= 0) continue;

    const mrp = priceLeaves.find((amount) => amount > price);
    const img = card.querySelector("img");
    const titleAttr = card.querySelector("a[title]")?.getAttribute("title");
    const title = (titleAttr || img?.alt || text.split("₹")[0] || "")
      .trim()
      .slice(0, 180);
    if (title.length < 8) continue;

    let rating: number | undefined;
    let reviewCount: number | undefined;
    // Rendered as "3.9(36,970)" or "4(65,513)".
    const ratingMatch = text.match(
      /\b([1-5](?:\.\d)?)\s*\(\s*([\d,]+)\s*\)/
    );
    if (ratingMatch) {
      const value = Number(ratingMatch[1]);
      if (value > 0 && value <= 5) rating = value;
      reviewCount = Number(ratingMatch[2].replace(/,/g, ""));
    } else {
      const labelled = text.match(
        /\b([1-5](?:\.\d)?)\s*(?:[★☆]\s*)?\(?([\d,.]+)\s*[KkLl]?\)?\s*(?:Ratings|Reviews)\b/i
      );
      if (labelled) {
        const value = Number(labelled[1]);
        if (value > 0 && value <= 5) rating = value;
        reviewCount = Number(labelled[2].replace(/,/g, "").trim());
      } else {
        const bare = text.match(/\b([1-5]\.\d)\b/);
        if (bare) {
          const value = Number(bare[1]);
          if (value > 0 && value <= 5) rating = value;
        }
      }
    }

    const srcset = img?.getAttribute("srcset") || "";
    let imageUrl =
      srcset
        .split(",")
        .map((entry) => entry.trim().split(/\s+/)[0])
        .filter(Boolean)
        .at(-1) ||
      img?.getAttribute("src") ||
      "";
    if (imageUrl.startsWith("//")) imageUrl = `https:${imageUrl}`;
    if (imageUrl.length > 500) imageUrl = imageUrl.slice(0, 500);

    let productUrl = "";
    try {
      productUrl = new URL(href, window.location.origin).toString();
    } catch {
      productUrl = `https://www.flipkart.com${href}`;
    }

    const sponsored = Boolean(
      card.getAttribute("data-tkid")?.startsWith("ADVIEW_") ||
        card.querySelector('[data-tkid^="ADVIEW_"]')
    );

    seen.add(externalId);
    items.push({
      externalId,
      title,
      price,
      ...(mrp === undefined ? {} : { mrp }),
      ...(imageUrl.startsWith("http") ? { imageUrl } : {}),
      productUrl,
      ...(rating === undefined ? {} : { rating }),
      ...(reviewCount === undefined || !Number.isFinite(reviewCount)
        ? {}
        : { reviewCount }),
      ...(sponsored ? { sponsored: true } : {}),
    });

    if (items.length >= limit) break;
  }

  return items;
}

function normalizeProducts(
  raw: {
    externalId: string;
    title: string;
    price: number;
    mrp?: number;
    imageUrl?: string;
    productUrl: string;
    rating?: number;
    reviewCount?: number;
    sponsored?: boolean;
  }[]
): ExtractedProduct[] {
  const seen = new Set<string>();
  const byTitle = new Map<string, ExtractedProduct>();

  for (const product of raw) {
    if (seen.has(product.externalId)) continue;
    if (!product.title || product.title.length < 8) continue;
    if (!Number.isFinite(product.price) || product.price <= 0) continue;
    if (!product.productUrl.startsWith("http")) continue;
    seen.add(product.externalId);

    const normalized: ExtractedProduct = {
      ...product,
      title: product.title.replace(/\s+/g, " ").slice(0, 180),
      rating:
        product.rating !== undefined &&
        product.rating > 0 &&
        product.rating <= 5
          ? product.rating
          : undefined,
      reviewCount:
        product.reviewCount !== undefined && product.reviewCount >= 0
          ? product.reviewCount
          : undefined,
    };

    // Flipkart shows the same model from several sellers. Keep the listing
    // with the strongest social proof instead of repeating it in the shortlist.
    const titleKey = normalized.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const existing = byTitle.get(titleKey);
    if (!existing) {
      byTitle.set(titleKey, normalized);
      continue;
    }
    const weight = (item: ExtractedProduct) =>
      (item.reviewCount ?? 0) + (item.rating ?? 0) * 100;
    if (weight(normalized) > weight(existing)) {
      byTitle.set(titleKey, normalized);
    }
  }

  return Array.from(byTitle.values());
}

function shortTitle(title: string) {
  return title.length > 54 ? `${title.slice(0, 54)}…` : title;
}

type ProductPageResearch = {
  highlights: string[];
  specs: string[];
};

/**
 * Flipkart titles are written as a feature list: "TRIGGR Punkheadz Z4 with
 * 50H Battery, Dual Pairing, 40mm Drivers, BT v6.0". When a product page is
 * slow or queued, this keeps the comparison useful without inventing specs.
 */
function titleResearch(title: string): ProductPageResearch {
  const all = title
    .split(/[,|]/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part.length >= 3 && part.length <= 140);
  // The first segment is the product name, not a feature. Keep it only when the
  // title has no feature list at all.
  const parts = all.length > 1 ? all.slice(1) : all;

  const specLike = parts.filter((part) =>
    /\d|bluetooth|battery|driver|enc|anc|mic|pairing|gaming|noise|charge|playtime|water|resist|display|ram|storage|processor|refresh|resolution|warranty|ipx?\d/i.test(
      part
    )
  );
  const selected = cleanLines(specLike.length >= 2 ? specLike : parts, 6);
  return { highlights: selected, specs: [] };
}

/**
 * Reads a product page without changing the cart. The search card only has
 * price, rating and review count; the page adds "Product highlights" and,
 * when it renders, the specifications table.
 *
 * Product pages are rate-limited far more aggressively than search pages, so
 * this is deliberately time-boxed and always falls back to the listing title.
 */
async function readProductResearch(
  page: NonNullable<Page>,
  product: RankedProduct
): Promise<ProductPageResearch> {
  const fallback = titleResearch(product.title);

  try {
    await page.goto(product.productUrl, {
      waitUntil: "domcontentloaded",
      timeout: 20_000,
    });
    await page.waitForTimeout(2000);

    // Do not spend the run retrying Flipkart's queue page. The title already
    // carries the headline specs.
    if (await isBusyGate(page)) return fallback;

    const body = await page
      .evaluate(() => (document.body.innerText || "").slice(0, 6000))
      .catch(() => "");
    if (!/product highlights|specifications/i.test(body)) return fallback;

    // The specs card starts collapsed. Clicking its pressable parent is best
    // effort; the extraction below works with the highlights even if it fails.
    await page
      .evaluate(() => {
        const leaves = Array.from(
          document.querySelectorAll("div, span, button")
        ).filter(
          (element) =>
            element.children.length === 0 &&
            /^(show more|all details)$/i.test(
              (element.textContent || "").trim()
            )
        );

        for (const leaf of leaves) {
          let card = leaf.parentElement;
          let belongsToSpecs = false;
          for (let depth = 0; depth < 8 && card; depth++) {
            if (/specifications/i.test(card.textContent || "")) {
              belongsToSpecs = true;
              break;
            }
            card = card.parentElement;
          }
          if (!belongsToSpecs) continue;

          let target = leaf as HTMLElement;
          for (let depth = 0; depth < 6; depth++) {
            if (
              target.getAttribute("role") === "button" ||
              target.hasAttribute("tabindex")
            ) {
              break;
            }
            if (!target.parentElement) break;
            target = target.parentElement;
          }
          target.click();
        }
      })
      .catch(() => {});
    await page.waitForTimeout(1200);

    const raw = await page.evaluate(readProductResearchInPage);
    const highlights = cleanLines(raw.highlights, 8);
    const specs = pairSpecs(cleanLines(raw.specs, 30));

    if (highlights.length === 0 && specs.length === 0) return fallback;

    return {
      highlights: cleanLines(
        [...highlights, ...fallback.highlights],
        8
      ),
      specs: specs.length > 0 ? specs : fallback.specs,
    };
  } catch (error) {
    console.warn("[agent] product research failed", product.externalId, error);
    return fallback;
  }
}

/**
 * Runs inside the browser. Keep this function self-contained: Playwright
 * serializes its source, so it cannot close over constants from this module.
 */
function readProductResearchInPage() {
  const lines = (document.body.innerText || "")
    .split(/\n+/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => line.length > 1 && line.length <= 140);

  const highlights: string[] = [];
  const specs: string[] = [];
  let mode: "" | "highlights" | "specs" = "";

  for (const line of lines) {
    if (/^highlights$/i.test(line)) {
      mode = "highlights";
      continue;
    }
    if (/^specifications$/i.test(line)) {
      mode = "specs";
      continue;
    }
    if (
      /^(description|ratings & reviews|questions about this product|seller|similar products|recently viewed|product details|customers also viewed|from flipkart|compare similar products)$/i.test(
        line
      )
    ) {
      mode = "";
      continue;
    }
    if (!mode) continue;

    if (mode === "highlights") {
      if (highlights.length < 8) highlights.push(line);
    } else if (specs.length < 40) {
      specs.push(line);
    }
  }

  return { highlights, specs };
}

const SPEC_SECTION_LABELS = new Set([
  "general",
  "audio features",
  "connectivity",
  "design",
  "features",
  "power",
  "display",
  "memory",
  "processor",
  "camera",
  "warranty",
  "dimensions",
  "in the box",
  "additional features",
  "services",
  "important note",
  "battery",
  "performance",
  "storage",
  "operating system",
]);

function cleanLines(lines: string[], limit: number) {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const line of lines) {
    const text = line.replace(/\s+/g, " ").trim();
    if (text.length < 2 || text.length > 140) continue;
    if (
      /^(add to compare|share|wishlist|buy now|add to cart|view details|flipkart plus|assured|best seller|trending|new arrival)$/i.test(
        text
      )
    ) {
      continue;
    }
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(text);
    if (cleaned.length === limit) break;
  }
  return cleaned;
}

/**
 * Flipkart's specs panel renders each label and value on separate lines.
 * Pair them back into "Label: Value" strings; leave strings that already
 * contain a colon alone.
 */
function pairSpecs(lines: string[]) {
  const pairs: string[] = [];
  let pending = "";

  for (const line of lines) {
    const text = line.trim();
    if (!text) continue;
    // Flipkart sometimes leaves marketing copy inside the specs card. Those
    // paragraphs are long and end in a truncated "...more"; skip them rather
    // than presenting prose as a specification.
    if (text.length > 100) {
      pending = "";
      continue;
    }
    if (SPEC_SECTION_LABELS.has(text.toLowerCase().replace(/:$/, ""))) {
      continue;
    }
    if (text.includes(":")) {
      pairs.push(text);
      pending = "";
      continue;
    }
    if (pending) {
      pairs.push(`${pending}: ${text}`);
      pending = "";
    } else {
      pending = text;
    }
    if (pairs.length >= 12) break;
  }

  return pairs;
}

function failureMessage(code: string) {
  switch (code) {
    case "CANCELLED":
      return "Run cancelled.";
    case "BLOCKED":
      return "Flipkart showed a bot challenge, so I stopped instead of hammering it. Try again in a minute.";
    case "FLIPKART_BUSY":
      return "Flipkart queued this browser behind a busy gate and didn't let the page through. Try again in a minute.";
    case "NO_PRODUCTS":
      return "I opened Flipkart but couldn't read any product cards. Try a shorter query or a different budget.";
    case "TAKEOVER_TIMEOUT":
      return "I waited for you to finish logging in, but the session timed out.";
    case "RUN_TIMEOUT":
      return "The run took too long and was stopped.";
    case "BROWSER_NOT_CONFIGURED":
      return "The browser service isn't configured yet, so the run didn't start.";
    case "FLIPKART_DOWN":
      return "Flipkart didn't respond properly, so the run stopped.";
    default:
      return "The run failed before I could finish.";
  }
}
