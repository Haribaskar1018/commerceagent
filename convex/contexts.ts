import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";

/**
 * One Browserbase context per user + retailer.
 *
 * A context keeps the browser's cookies and local storage between sessions, so
 * a Flipkart login completed during a takeover is reused by later runs. Only
 * the provider context id is stored here; the cookie jar never leaves
 * Browserbase.
 */

export const get = internalQuery({
  args: {
    userId: v.id("users"),
    retailerId: v.id("retailers"),
  },
  handler: async (ctx, { userId, retailerId }) => {
    return await ctx.db
      .query("contexts")
      .withIndex("by_user_retailer", (q) =>
        q.eq("userId", userId).eq("retailerId", retailerId)
      )
      .unique();
  },
});

export const save = internalMutation({
  args: {
    userId: v.id("users"),
    retailerId: v.id("retailers"),
    providerContextId: v.string(),
  },
  handler: async (ctx, { userId, retailerId, providerContextId }) => {
    const existing = await ctx.db
      .query("contexts")
      .withIndex("by_user_retailer", (q) =>
        q.eq("userId", userId).eq("retailerId", retailerId)
      )
      .unique();

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        providerContextId,
        lastUsedAt: now,
      });
      return existing._id;
    }

    return await ctx.db.insert("contexts", {
      userId,
      retailerId,
      providerContextId,
      lastUsedAt: now,
    });
  },
});

export const touch = internalMutation({
  args: {
    userId: v.id("users"),
    retailerId: v.id("retailers"),
  },
  handler: async (ctx, { userId, retailerId }) => {
    const existing = await ctx.db
      .query("contexts")
      .withIndex("by_user_retailer", (q) =>
        q.eq("userId", userId).eq("retailerId", retailerId)
      )
      .unique();
    if (existing) {
      await ctx.db.patch(existing._id, { lastUsedAt: Date.now() });
    }
  },
});

/** Called when Browserbase rejects a stored context so the next run starts clean. */
export const clear = internalMutation({
  args: {
    userId: v.id("users"),
    retailerId: v.id("retailers"),
  },
  handler: async (ctx, { userId, retailerId }) => {
    const existing = await ctx.db
      .query("contexts")
      .withIndex("by_user_retailer", (q) =>
        q.eq("userId", userId).eq("retailerId", retailerId)
      )
      .unique();
    if (existing) {
      await ctx.db.delete(existing._id);
    }
  },
});
