import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Doc } from "../_generated/dataModel";

type Ctx = QueryCtx | MutationCtx;

/**
 * Resolve the signed-in Clerk identity to a ShopAgent user row.
 *
 * `identity.subject` is Clerk's stable user ID. Never look users up by email:
 * a user can change their email without becoming a different user.
 */
export async function getCurrentUser(ctx: Ctx): Promise<Doc<"users"> | null> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  return await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();
}

/**
 * For mutations only. Throws when the Clerk user has not been mirrored into
 * the database yet. The client calls `users.ensure` on mount; every data
 * mutation runs after that.
 */
export async function requireUser(ctx: MutationCtx): Promise<Doc<"users">> {
  const user = await getCurrentUser(ctx);
  if (!user || user.deletedAt) {
    throw new Error("Not signed in");
  }
  return user;
}
