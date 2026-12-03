import type { AuthConfig } from "convex/server";
import { env } from "./_generated/server";

/**
 * Trust Clerk-issued JWTs on this Convex deployment.
 *
 * `CLERK_JWT_ISSUER_DOMAIN` is the Clerk Frontend API URL
 * (for example https://your-app.clerk.accounts.dev). It is declared in
 * `convex.config.ts`, so a deploy fails early if it is missing.
 */
export default {
  providers: [
    {
      domain: env.CLERK_JWT_ISSUER_DOMAIN,
      applicationID: "convex",
    },
  ],
} satisfies AuthConfig;
