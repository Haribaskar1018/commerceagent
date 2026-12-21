import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./lib/auth";

/** The signed-in user's conversations, most recently active first. */
export const list = query({
  args: { includeArchived: v.optional(v.boolean()) },
  handler: async (ctx, { includeArchived }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];

    const rows = await ctx.db
      .query("conversations")
      .withIndex("by_user_last_message", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(100);

    return includeArchived ? rows : rows.filter((row) => !row.archived);
  },
});

export const get = query({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await getCurrentUser(ctx);
    if (!user) return null;

    const conversation = await ctx.db.get(conversationId);
    // Ownership check: never leak another user's row.
    if (!conversation || conversation.userId !== user._id) return null;
    return conversation;
  },
});

export const create = mutation({
  args: { title: v.optional(v.string()) },
  handler: async (ctx, { title }) => {
    const user = await requireUser(ctx);
    const now = Date.now();
    return await ctx.db.insert("conversations", {
      userId: user._id,
      title: (title ?? "New conversation").slice(0, 120),
      lastMessageAt: now,
      archived: false,
    });
  },
});

export const rename = mutation({
  args: { conversationId: v.id("conversations"), title: v.string() },
  handler: async (ctx, { conversationId, title }) => {
    const user = await requireUser(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) {
      throw new Error("Conversation not found");
    }

    const trimmed = title.trim().slice(0, 120);
    if (!trimmed) throw new Error("Title cannot be empty");
    await ctx.db.patch(conversationId, { title: trimmed });
  },
});

export const setArchived = mutation({
  args: { conversationId: v.id("conversations"), archived: v.boolean() },
  handler: async (ctx, { conversationId, archived }) => {
    const user = await requireUser(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) {
      throw new Error("Conversation not found");
    }
    await ctx.db.patch(conversationId, { archived });
  },
});

export const remove = mutation({
  args: { conversationId: v.id("conversations") },
  handler: async (ctx, { conversationId }) => {
    const user = await requireUser(ctx);
    const conversation = await ctx.db.get(conversationId);
    if (!conversation || conversation.userId !== user._id) {
      throw new Error("Conversation not found");
    }

    // Delete dependents first so nothing is orphaned.
    const messages = await ctx.db
      .query("messages")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    for (const message of messages) await ctx.db.delete(message._id);

    const runs = await ctx.db
      .query("runs")
      .withIndex("by_conversation", (q) => q.eq("conversationId", conversationId))
      .collect();
    for (const run of runs) {
      const steps = await ctx.db
        .query("runSteps")
        .withIndex("by_run", (q) => q.eq("runId", run._id))
        .collect();
      for (const step of steps) await ctx.db.delete(step._id);

      const products = await ctx.db
        .query("products")
        .withIndex("by_run", (q) => q.eq("runId", run._id))
        .collect();
      for (const product of products) await ctx.db.delete(product._id);

      const shares = await ctx.db
        .query("shares")
        .withIndex("by_run", (q) => q.eq("runId", run._id))
        .collect();
      for (const share of shares) await ctx.db.delete(share._id);

      await ctx.db.delete(run._id);
    }

    await ctx.db.delete(conversationId);
  },
});
