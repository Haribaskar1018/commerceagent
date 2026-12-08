import { auth, clerkClient } from "@clerk/nextjs/server";
import { localBrowser, Stagehand } from "@browserbasehq/stagehand";
import { ConvexHttpClient } from "convex/browser";
import path from "node:path";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { runAgent, type AgentDeps } from "@/convex/agent/run";

/**
 * Local browser runner.
 *
 * The public deployment drives Browserbase, whose datacenter IPs Flipkart
 * queues behind the "all of India is here" gate. In local mode the same agent
 * loop drives Chrome on the user's machine instead, so the product page loads
 * from their residential connection. The browser window stays visible: login
 * and OTP are always typed by the human, never by the model.
 */
export async function POST(request: Request) {
  if (process.env.LOCAL_AGENT !== "1") {
    return NextResponse.json(
      { error: "The local runner is disabled." },
      { status: 404 }
    );
  }

  const { userId, sessionId, getToken } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    runId?: unknown;
  } | null;
  const runId = body?.runId;
  if (typeof runId !== "string" || !/^[a-z0-9]{32}$/.test(runId)) {
    return NextResponse.json({ error: "Invalid run id." }, { status: 400 });
  }

  // ConvexHttpClient holds one token for the whole run, and Clerk's default
  // template token lives for a minute. A run can sit in human takeover for
  // five, so mint a token that covers the watchdog window instead of losing
  // the run half-way through.
  let token = await getToken({ template: "convex" });
  if (sessionId) {
    try {
      const clerk = await clerkClient();
      const minted = await clerk.sessions.getToken(sessionId, "convex", 900);
      token = minted.jwt;
    } catch (error) {
      console.warn(
        "[local-agent] long-lived token failed, using the session token",
        error
      );
    }
  }

  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!token || !convexUrl) {
    return NextResponse.json(
      { error: "Convex is not configured for this session." },
      { status: 500 }
    );
  }

  try {
    const claims = JSON.parse(
      Buffer.from(token.split(".")[1], "base64url").toString()
    ) as { exp?: number };
    if (claims.exp) {
      console.log(
        "[local-agent] convex token ttl",
        claims.exp - Math.floor(Date.now() / 1000),
        "s"
      );
    }
  } catch {
    // A malformed token fails on the first Convex call with a clearer error.
  }

  const client = new ConvexHttpClient(convexUrl);
  client.setAuth(token);

  const claimed = await client.mutation(api.runs.localClaim, {
    runId: runId as Id<"runs">,
  });
  if (!claimed) {
    return NextResponse.json(
      { error: "This run is not queued any more." },
      { status: 409 }
    );
  }

  const deps: AgentDeps = {
    load: async () => claimed,
    ensureRetailer: async () => claimed.retailerId,
    step: async (args) => {
      await client.mutation(api.runs.localStep, {
        runId: claimed.run._id,
        ...args,
      });
    },
    flags: async () =>
      await client.query(api.runs.localFlags, { runId: claimed.run._id }),
    beginTakeover: async () => {
      await client.mutation(api.runs.localBeginTakeover, {
        runId: claimed.run._id,
      });
    },
    endTakeover: async () => {
      await client.mutation(api.runs.localEndTakeover, {
        runId: claimed.run._id,
      });
    },
    launch: async (_retailerId, llm) => {
      const userDataDir = path.join(
        process.cwd(),
        ".local-browser",
        "flipkart"
      );
      const browser = await localBrowser.launch({
        userDataDir,
        headless: false,
        viewport: { width: 1366, height: 900 },
      });
      try {
        const stagehand = await Stagehand.create({
          browser,
          ...(llm ? { model: llm } : {}),
        });
        const page = await browser.context.activePage();
        if (!page) throw new Error("Chrome opened without a page.");
        return {
          browser,
          stagehand,
          page,
          readySummary: "Browser ready — local Chrome is open",
        };
      } catch (error) {
        await browser.close().catch(() => {});
        throw error;
      }
    },
    markDone: async (args) => {
      await client.mutation(api.runs.localDone, {
        runId: claimed.run._id,
        ...args,
      });
    },
    fail: async (args) => {
      await client.mutation(api.runs.localFail, {
        runId: claimed.run._id,
        ...args,
      });
    },
    // Leave the visible Chrome window open after a successful cart run. The
    // shopper reviews the cart and pays there; closing it is their choice.
    keepBrowserOpen: true,
  };

  // The HTTP response returns immediately so the composer is not held open for
  // the whole run. Next.js keeps this Node process alive in local dev, which is
  // where the local runner is enabled.
  void runAgent(deps).catch(async (error) => {
    console.error("[local-agent] run failed", error);
    await client
      .mutation(api.runs.localFail, {
        runId: claimed.run._id,
        status: "failed",
        errorCode: "RUN_FAILED",
        message:
          "The local browser run failed before I could finish.",
      })
      .catch(() => {});
  });

  return NextResponse.json({ started: true });
}
