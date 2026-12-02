import { convexAuth } from "@convex-dev/auth/server";
import { Password } from "@convex-dev/auth/providers/Password";

const FREE_RUNS = 5;

/**
 * Email + password auth. No third-party email service: accounts are usable
 * immediately. Add verification via Resend when we start sending receipts.
 */
export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [Password],
  callbacks: {
    /**
     * Runs inside the sign-up mutation, so the grant and the cached balance
     * land atomically with the user row — same rule as every credit change.
     */
    async afterUserCreatedOrUpdated(ctx, { userId, existingUserId }) {
      if (existingUserId) return;

      const now = Date.now();
      await ctx.db.patch(userId, {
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
    },
  },
});
