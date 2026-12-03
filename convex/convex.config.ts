import { defineApp } from "convex/server";
import { v } from "convex/values";

/**
 * Declares the deployment environment this app needs. Convex fails the deploy
 * early if a required variable is missing, instead of failing at request time.
 */
const app = defineApp({
  env: {
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
  },
});

export default app;
