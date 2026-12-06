import { internalMutation, internalQuery } from "./_generated/server";

const FLIPKART = {
  name: "Flipkart",
  domain: "flipkart.com",
  adapterKey: "flipkart",
  enabled: true,
};

/**
 * The retailer catalog is tiny in v1, so it is seeded lazily instead of
 * managed with a dashboard. Read-only from the agent, which only needs the id
 * to attach products.
 */
export const ensureFlipkart = internalMutation({
  args: {},
  handler: async (ctx) => {
    const existing = await ctx.db
      .query("retailers")
      .withIndex("by_adapter", (q) => q.eq("adapterKey", FLIPKART.adapterKey))
      .unique();

    if (existing) {
      if (!existing.enabled) {
        await ctx.db.patch(existing._id, { enabled: true });
      }
      return existing._id;
    }

    return await ctx.db.insert("retailers", FLIPKART);
  },
});

/** Used by the run action to map a retailer slug to a document id. */
export const flipkart = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("retailers")
      .withIndex("by_adapter", (q) => q.eq("adapterKey", FLIPKART.adapterKey))
      .unique();
  },
});
