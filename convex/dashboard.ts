import { query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";

/**
 * The dashboard's recent shortlists: up to three most recent finished runs
 * with products, newest conversation first. Everything is derived from the
 * signed-in user's own rows.
 */
export const recentShortlists = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const conversations = await ctx.db
      .query("conversations")
      .withIndex("by_user_last_message", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(12);

    const recent = [];
    for (const conversation of conversations) {
      if (recent.length >= 3) break;
      if (conversation.archived) continue;

      const runs = await ctx.db
        .query("runs")
        .withIndex("by_conversation", (q) =>
          q.eq("conversationId", conversation._id)
        )
        .order("desc")
        .take(5);
      const run = runs.find((candidate) => candidate.status === "done");
      if (!run) continue;

      const products = await ctx.db
        .query("products")
        .withIndex("by_run_rank", (q) => q.eq("runId", run._id))
        .order("asc")
        .collect();
      if (products.length === 0) continue;

      const topPick = products.find((product) => product.recommended) ?? products[0];
      const share = await ctx.db
        .query("shares")
        .withIndex("by_run", (q) => q.eq("runId", run._id))
        .first();

      recent.push({
        conversationId: conversation._id,
        runId: run._id,
        title: conversation.title,
        endedAt: run.endedAt ?? conversation.lastMessageAt,
        productCount: products.length,
        shared: Boolean(share),
        topPick: {
          title: topPick.title,
          price: topPick.price,
          imageUrl: topPick.imageUrl ?? null,
          cartOutcome: topPick.cartOutcome ?? null,
        },
      });
    }

    return recent;
  },
});
