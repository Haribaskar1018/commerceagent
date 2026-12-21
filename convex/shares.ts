import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireUser } from "./lib/auth";

/**
 * Shareable shortlists.
 *
 * One active share per finished run. The owner creates the link from the
 * workspace; anyone with the token can read the shortlist without signing in.
 * Revoking deletes the row, which immediately closes the public page.
 */
const TOKEN_PATTERN = /^[a-z0-9]{24,64}$/;

export const create = mutation({
  args: { runId: v.id("runs"), token: v.string() },
  handler: async (ctx, { runId, token }) => {
    const user = await requireUser(ctx);
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Run not found" });
    }
    if (run.status !== "done") {
      throw new ConvexError({
        code: "NOT_READY",
        message: "The shortlist can be shared once the run finishes.",
      });
    }
    if (!TOKEN_PATTERN.test(token)) {
      throw new ConvexError({
        code: "INVALID_TOKEN",
        message: "The share token was not valid.",
      });
    }

    const product = await ctx.db
      .query("products")
      .withIndex("by_run", (q) => q.eq("runId", runId))
      .first();
    if (!product) {
      throw new ConvexError({
        code: "EMPTY_SHORTLIST",
        message: "Nothing was shortlisted on this run.",
      });
    }

    // Idempotent: reopening the dialog reuses the existing link.
    const existing = await ctx.db
      .query("shares")
      .withIndex("by_run", (q) => q.eq("runId", runId))
      .first();
    if (existing) return { token: existing.token, created: false };

    const clash = await ctx.db
      .query("shares")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (clash) {
      throw new ConvexError({
        code: "TOKEN_IN_USE",
        message: "Could not create a unique link. Try again.",
      });
    }

    await ctx.db.insert("shares", {
      token,
      runId,
      conversationId: run.conversationId,
      userId: user._id,
      createdAt: Date.now(),
    });
    return { token, created: true };
  },
});

export const revoke = mutation({
  args: { runId: v.id("runs") },
  handler: async (ctx, { runId }) => {
    const user = await requireUser(ctx);
    const run = await ctx.db.get(runId);
    if (!run || run.userId !== user._id) {
      throw new ConvexError({ code: "NOT_FOUND", message: "Run not found" });
    }

    const shares = await ctx.db
      .query("shares")
      .withIndex("by_run", (q) => q.eq("runId", runId))
      .collect();
    for (const share of shares) await ctx.db.delete(share._id);
    return null;
  },
});

/**
 * Public, unauthenticated read by token. Returns only what the shared page
 * needs: the prompt, when the run finished, and its shortlist.
 */
export const get = query({
  args: { token: v.string() },
  handler: async (ctx, { token }) => {
    if (!TOKEN_PATTERN.test(token)) return null;

    const share = await ctx.db
      .query("shares")
      .withIndex("by_token", (q) => q.eq("token", token))
      .first();
    if (!share) return null;

    const run = await ctx.db.get(share.runId);
    if (!run || run.status !== "done" || run.userId !== share.userId) {
      return null;
    }

    const products = await ctx.db
      .query("products")
      .withIndex("by_run_rank", (q) => q.eq("runId", run._id))
      .order("asc")
      .collect();
    if (products.length === 0) return null;

    return {
      prompt: run.prompt,
      // Fall back to the share time if a legacy run has no endedAt.
      endedAt: run.endedAt ?? share.createdAt,
      sharedAt: share.createdAt,
      stepCount: run.stepCount ?? 0,
      productCount: products.length,
      products,
    };
  },
});
