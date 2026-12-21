import { v } from "convex/values";
import { query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";

/**
 * One reactive read for a conversation screen: conversation, messages, the
 * latest run's timeline and products, and the run count.
 */
export const detail = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) return null;

    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", conversationId)
      )
      .order("asc")
      .take(200);

    const runs = await ctx.db
      .query("runs")
      .withIndex("by_conversation", (q) =>
        q.eq("conversationId", conversationId)
      )
      .order("desc")
      .take(20);

    const latestRun = runs[0] ?? null;
    const steps = latestRun
      ? await ctx.db
          .query("runSteps")
          .withIndex("by_run", (q) => q.eq("runId", latestRun._id))
          .order("asc")
          .collect()
      : [];
    const products = latestRun
      ? await ctx.db
          .query("products")
          .withIndex("by_run_rank", (q) => q.eq("runId", latestRun._id))
          .order("asc")
          .collect()
      : [];
    const share = latestRun
      ? await ctx.db
          .query("shares")
          .withIndex("by_run", (q) => q.eq("runId", latestRun._id))
          .first()
      : null;

    return {
      conversation,
      messages,
      latestRun,
      steps,
      products,
      shareToken: share?.token ?? null,
      runCount: runs.length,
      runsRemaining: user.runsRemaining,
      plan: user.plan,
    };
  },
});
