import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { getCurrentUser, requireUser } from "./lib/auth";

const FREE_RUNS = 5;

/**
 * Mirror the Clerk user into our database on first authenticated load.
 *
 * Idempotent: repeated calls return the existing row. This is also the single
 * place the free grant is issued, so the balance and the ledger entry are
 * written in the same mutation.
 */
export const ensure = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not signed in");

    const existing = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();
    if (existing) return existing._id;

    const now = Date.now();
    const userId = await ctx.db.insert("users", {
      clerkId: identity.subject,
      email: identity.email,
      name: identity.name,
      // `picture` is JSON in the identity type; only persist a real URL string.
      image: typeof identity.picture === "string" ? identity.picture : undefined,
      plan: "free",
      runsRemaining: FREE_RUNS,
      freeRunsUsed: 0,
      createdAt: now,
    });

    await ctx.db.insert("usageEvents", {
      userId,
      kind: "grant",
      delta: FREE_RUNS,
      balanceAfter: FREE_RUNS,
      note: "Free beta grant",
      createdAt: now,
    });

    return userId;
  },
});

/** The signed-in user's record, or null. The only place identity is resolved. */
export const me = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user || user.deletedAt) return null;
    return {
      _id: user._id,
      name: user.name ?? null,
      email: user.email ?? null,
      image: user.image ?? null,
      plan: user.plan,
      runsRemaining: user.runsRemaining,
      createdAt: user.createdAt,
    };
  },
});

export const updateName = mutation({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const user = await requireUser(ctx);

    const trimmed = name.trim();
    if (trimmed.length < 1 || trimmed.length > 80) {
      throw new Error("Name must be between 1 and 80 characters");
    }
    await ctx.db.patch(user._id, { name: trimmed });
  },
});

/** The usage ledger for the signed-in user, newest first. */
export const usage = query({
  args: {},
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    if (!user) return [];
    return await ctx.db
      .query("usageEvents")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(50);
  },
});
