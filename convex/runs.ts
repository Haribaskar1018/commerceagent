import { ConvexError, v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";
import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { internal } from "./_generated/api";
import { getCurrentUser, requireUser } from "./lib/auth";

/**
 * A browser run is capped at four minutes of agent work plus five minutes of
 * human takeover (ten for local Chrome, which is not a metered session). The
 * takeover time is added back to the agent budget, so the watchdog needs enough
 * headroom for both windows plus cleanup.
 */
const REAP_AFTER_MS = 12 * 60 * 1000;
const LOCAL_REAP_AFTER_MS = 16 * 60 * 1000;
const CANCEL_GRACE_MS = 30 * 1000;

const productValidator = v.object({
  externalId: v.string(),
  title: v.string(),
  price: v.number(),
  mrp: v.optional(v.number()),
  imageUrl: v.optional(v.string()),
  productUrl: v.string(),
  rating: v.optional(v.number()),
  reviewCount: v.optional(v.number()),
  inStock: v.optional(v.boolean()),
  sponsored: v.optional(v.boolean()),
  rank: v.optional(v.number()),
  rationale: v.optional(v.string()),
  features: v.optional(v.array(v.string())),
  specs: v.optional(v.array(v.string())),
  recommended: v.optional(v.boolean()),
  cartOutcome: v.optional(
    v.union(
      v.literal("added"),
      v.literal("already-in-cart"),
      v.literal("buy-now-only"),
      v.literal("failed")
    )
  ),
});

/**
 * Start a browser run: save the user message and schedule the agent. Runs are
 * unmetered during the private beta, so there is no charge or ledger entry.
 */
export const start = mutation({
  args: {
    conversationId: v.id("conversations"),
    prompt: v.string(),
    runner: v.optional(v.union(v.literal("cloud"), v.literal("local"))),
  },
  handler: async (ctx, { conversationId, prompt, runner }) => {
    const user = await requireUser(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Conversation not found" });
    }

    const trimmed = prompt.trim();
    if (trimmed.length < 2 || trimmed.length > 600) {
      throw new ConvexError({
        code: "INVALID_PROMPT",
        message: "Ask for something between 2 and 600 characters.",
      });
    }

    // One browser at a time per user keeps browser concurrency honest.
    for (const status of ["queued", "running", "awaiting_human"] as const) {
      const active = await ctx.db
        .query("runs")
        .withIndex("by_user_status", (q) =>
          q.eq("userId", user._id).eq("status", status)
        )
        .first();
      if (active) {
        throw new ConvexError({
          code: "ACTIVE_RUN",
          message: "One run at a time. Finish the current run first.",
        });
      }
    }

    // Runs are unmetered during the private beta: no quota check, no charge
    // and no refund path for new runs. The legacy billing fields stay on the
    // schema so previously charged runs can still be refunded.
    const now = Date.now();

    const runId = await ctx.db.insert("runs", {
      conversationId,
      userId: user._id,
      status: "queued",
      kind: "browser",
      runner: runner ?? "cloud",
      prompt: trimmed,
    });

    await ctx.db.insert("messages", {
      conversationId,
      role: "user",
      content: trimmed,
      runId,
      createdAt: now,
    });

    await ctx.db.patch(conversationId, {
      lastMessageAt: now,
      ...(conversation.title === "New conversation"
        ? { title: trimmed.slice(0, 120) }
        : {}),
    });

    if (runner !== "local") {
      await ctx.scheduler.runAfter(0, internal.agent.run.execute, { runId });
    }
    await ctx.scheduler.runAfter(
      runner === "local" ? LOCAL_REAP_AFTER_MS : REAP_AFTER_MS,
      internal.runs.reap,
      { runId }
    );

    return runId;
  },
});

/** Everything the agent action needs to execute one run. */
export const loadForAgent = internalQuery({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run) return null;
    const conversation = await ctx.db.get(run.conversationId);
    if (!conversation) return null;
    return { run, conversation };
  },
});

/** Polled by the action while it holds a browser session open. */
export const agentFlags = internalQuery({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run) return null;
    return {
      status: run.status,
      cancelRequestedAt: run.cancelRequestedAt ?? null,
      resumeRequestedAt: run.resumeRequestedAt ?? null,
    };
  },
});

export const markRunning = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return false;
    await ctx.db.patch(runId, {
      status: "running",
      startedAt: run.startedAt ?? Date.now(),
      resumeRequestedAt: undefined,
    });
    return true;
  },
});

export const attachBrowser = internalMutation({
  args: {
    runId: v.id("runs"),
    providerSessionId: v.string(),
    liveViewUrl: v.string(),
  },
  handler: async (ctx, { runId, providerSessionId, liveViewUrl }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return;
    await ctx.db.patch(runId, { providerSessionId, liveViewUrl });
  },
});

export const addStep = internalMutation({
  args: {
    runId: v.id("runs"),
    index: v.number(),
    type: v.union(
      v.literal("navigate"),
      v.literal("search"),
      v.literal("extract"),
      v.literal("click"),
      v.literal("type"),
      v.literal("screenshot"),
      v.literal("human_takeover"),
      v.literal("done")
    ),
    summary: v.string(),
    durationMs: v.optional(v.number()),
  },
  handler: async (ctx, { runId, index, type, summary, durationMs }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return;
    await ctx.db.insert("runSteps", {
      runId,
      index,
      type,
      summary,
      ...(durationMs === undefined ? {} : { durationMs }),
    });
    await ctx.db.patch(runId, { stepCount: index + 1 });
  },
});

export const beginTakeover = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return false;
    await ctx.db.patch(runId, {
      status: "awaiting_human",
      resumeRequestedAt: undefined,
    });
    return true;
  },
});

export const endTakeover = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return false;
    await ctx.db.patch(runId, {
      status: "running",
      resumeRequestedAt: undefined,
    });
    return true;
  },
});

/**
 * Persist results and close the run. Idempotent for terminal runs so a late
 * action cannot overwrite a cancellation.
 */
export const markDone = internalMutation({
  args: {
    runId: v.id("runs"),
    retailerId: v.id("retailers"),
    products: v.array(productValidator),
    message: v.string(),
    stepCount: v.number(),
    costEstimate: v.optional(v.number()),
  },
  handler: async (ctx, { runId, retailerId, products, message, stepCount, costEstimate }) => {
    const run = await ctx.db.get(runId);
    if (!run || isTerminal(run.status)) return false;

    const existing = await ctx.db
      .query("products")
      .withIndex("by_run", (q) => q.eq("runId", runId))
      .collect();
    for (const product of existing) await ctx.db.delete(product._id);

    for (const product of products) {
      await ctx.db.insert("products", {
        runId,
        retailerId,
        currency: "INR",
        ...product,
      });
    }

    const now = Date.now();
    await ctx.db.insert("messages", {
      conversationId: run.conversationId,
      role: "assistant",
      content: message,
      runId,
      createdAt: now,
    });

    await ctx.db.patch(runId, {
      status: "done",
      endedAt: now,
      stepCount,
      costEstimate,
      // The live view is a bearer token for browser control. Drop it when the
      // session ends.
      liveViewUrl: undefined,
    });
    await ctx.db.patch(run.conversationId, { lastMessageAt: now });
    return true;
  },
});

export const fail = internalMutation({
  args: {
    runId: v.id("runs"),
    status: v.union(v.literal("failed"), v.literal("cancelled")),
    errorCode: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, { runId, status, errorCode, message }) => {
    const run = await ctx.db.get(runId);
    if (!run) return { refunded: false };
    return await finalizeFailure(ctx, run, status, errorCode, message);
  },
});

/**
 * Watchdog for an action that died without a `finally`, or a run that was
 * queued while the scheduler was unavailable.
 */
export const reap = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run) return;
    await finalizeFailure(
      ctx,
      run,
      "failed",
      "RUN_TIMEOUT",
      "The run timed out and was stopped."
    );
  },
});

/** Cancel grace: if the action doesn't observe the flag, close it here. */
export const forceCancel = internalMutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const run = await ctx.db.get(runId);
    if (!run) return;
    await finalizeFailure(
      ctx,
      run,
      "cancelled",
      "CANCELLED",
      "Run cancelled."
    );
  },
});

export const requestResume = mutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const user = await requireUser(ctx);
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Run not found" });
    }
    if (run.status !== "awaiting_human") {
      throw new ConvexError({
        code: "NOT_WAITING",
        message: "The agent is not waiting for you right now.",
      });
    }
    await ctx.db.patch(runId, { resumeRequestedAt: Date.now() });
  },
});

export const requestCancel = mutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const user = await requireUser(ctx);
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Run not found" });
    }
    if (isTerminal(run.status)) return;

    if (run.status === "queued") {
      await finalizeFailure(
        ctx,
        run,
        "cancelled",
        "CANCELLED",
        "Run cancelled before it started."
      );
      return;
    }

    await ctx.db.patch(runId, { cancelRequestedAt: Date.now() });
    await ctx.scheduler.runAfter(CANCEL_GRACE_MS, internal.runs.forceCancel, {
      runId,
    });
  },
});

/**
 * Local-runner handshake. The Next.js route drives Chrome on the user's
 * machine; these functions are its only bridge into the run lifecycle, and
 * each one verifies ownership before delegating to the internal mutation.
 */
export const localClaim = mutation({
  args: { runId: v.id("runs") },
  handler: async (
    ctx,
    { runId }
  ): Promise<{
    run: Doc<"runs">;
    conversation: Doc<"conversations">;
    retailerId: Id<"retailers">;
  } | null> => {
    const user = await requireUser(ctx);
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) return null;
    if (run.status !== "queued") return null;

    const started = await ctx.runMutation(internal.runs.markRunning, { runId });
    if (!started) return null;

    const loaded = await ctx.runQuery(internal.runs.loadForAgent, { runId });
    if (!loaded) return null;

    const retailerId = await ctx.runMutation(
      internal.retailers.ensureFlipkart,
      {}
    );
    return { ...loaded, retailerId };
  },
});

export const localFlags = query({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) return null;
    return {
      status: run.status,
      cancelRequestedAt: run.cancelRequestedAt ?? null,
      resumeRequestedAt: run.resumeRequestedAt ?? null,
    };
  },
});

export const localStep = mutation({
  args: {
    runId: v.id("runs"),
    index: v.number(),
    type: v.union(
      v.literal("navigate"),
      v.literal("search"),
      v.literal("extract"),
      v.literal("click"),
      v.literal("type"),
      v.literal("screenshot"),
      v.literal("human_takeover"),
      v.literal("done")
    ),
    summary: v.string(),
    durationMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwnedRun(ctx, args.runId);
    await ctx.runMutation(internal.runs.addStep, args);
  },
});

export const localBeginTakeover = mutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    await requireOwnedRun(ctx, runId);
    await ctx.runMutation(internal.runs.beginTakeover, { runId });
  },
});

export const localEndTakeover = mutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    await requireOwnedRun(ctx, runId);
    await ctx.runMutation(internal.runs.endTakeover, { runId });
  },
});

export const localDone = mutation({
  args: {
    runId: v.id("runs"),
    retailerId: v.id("retailers"),
    products: v.array(productValidator),
    message: v.string(),
    stepCount: v.number(),
    costEstimate: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireOwnedRun(ctx, args.runId);
    await ctx.runMutation(internal.runs.markDone, args);
  },
});

export const localFail = mutation({
  args: {
    runId: v.id("runs"),
    status: v.union(v.literal("failed"), v.literal("cancelled")),
    errorCode: v.string(),
    message: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireOwnedRun(ctx, args.runId);
    await ctx.runMutation(internal.runs.fail, args);
  },
});

async function requireOwnedRun(ctx: MutationCtx, runId: Id<"runs">) {
  const user = await requireUser(ctx);
  const run = await ctx.db.get(runId);
  if (!run || run.userId !== user._id) {
    throw new ConvexError({ code: "NOT_FOUND", message: "Run not found" });
  }
  return run;
}

/** Latest run for a conversation, owner-only. Used by the chat composite. */
export const latestForConversation = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) return null;

    const run = await ctx.db
      .query("runs")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", conversationId)
      )
      .order("desc")
      .first();
    if (!run) return null;

    const steps = await ctx.db
      .query("runSteps")
      .withIndex("by_run", (q) => q.eq("runId", run._id))
      .order("asc")
      .collect();
    const products = await ctx.db
      .query("products")
      .withIndex("by_run_rank", (q) => q.eq("runId", run._id))
      .order("asc")
      .collect();

    return { run, steps, products };
  },
});

function isTerminal(status: Doc<"runs">["status"]) {
  return status === "done" || status === "failed" || status === "cancelled";
}

/**
 * Shared terminal path for failures and cancellations. The run is refunded at
 * most once: `refundedAt` is the idempotency key.
 */
async function finalizeFailure(
  ctx: MutationCtx,
  run: Doc<"runs">,
  status: "failed" | "cancelled",
  errorCode: string,
  message?: string
) {
  if (isTerminal(run.status)) return { refunded: false };

  const now = Date.now();
  const refundable = Boolean(run.chargedAt) && !run.refundedAt;
  const user = await ctx.db.get(run.userId);
  const balanceAfter = refundable && user ? user.runsRemaining + 1 : 0;

  await ctx.db.patch(run._id, {
    status,
    endedAt: now,
    errorCode,
    liveViewUrl: undefined,
    ...(refundable ? { refundedAt: now } : {}),
  });

  if (refundable && user) {
    await ctx.db.patch(user._id, {
      runsRemaining: balanceAfter,
      freeRunsUsed:
        user.plan === "free" ? Math.max(0, user.freeRunsUsed - 1) : user.freeRunsUsed,
    });
    await ctx.db.insert("usageEvents", {
      userId: user._id,
      runId: run._id,
      kind: "refund",
      delta: 1,
      balanceAfter,
      note: status === "cancelled" ? "Cancelled run refunded" : "Failed run refunded",
      createdAt: now,
    });
  }

  const fallback =
    status === "cancelled"
      ? refundable
        ? "Run cancelled. Your run was refunded."
        : "Run cancelled."
      : refundable
        ? "Something went wrong and the run stopped. Your run was refunded."
        : "Something went wrong and the run stopped.";
  const content = message ?? fallback;

  await ctx.db.insert("messages", {
    conversationId: run.conversationId,
    role: "assistant",
    content,
    runId: run._id,
    createdAt: now,
  });
  await ctx.db.patch(run.conversationId, { lastMessageAt: now });

  return { refunded: refundable };
}

// Kept for `Id` type inference in client-side helpers and future queries.
export type RunId = Id<"runs">;
