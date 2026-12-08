import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

const nextConfig: NextConfig = {
  // Stagehand resolves its extension assets relative to import.meta.url; keep
  // the Node packages external so the bundler does not try to bundle them.
  serverExternalPackages: [
    "@browserbasehq/stagehand",
    "@browserbasehq/sdk",
  ],
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    // Clerk owns /sign-in and /sign-up. Keep the pre-Clerk URLs working:
    // they appear in old links, bookmarks and the first marketing screenshots.
    return [
      { source: "/login", destination: "/sign-in", permanent: false },
      { source: "/signup", destination: "/sign-up", permanent: false },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: "psna-7e",
  project: "web",

  // Only print logs for uploading source maps in CI.
  silent: !process.env.CI,

  // Pass an auth token through the environment when uploading source maps.
  // Without it, the build still succeeds and stack traces stay minified.
  authToken: process.env.SENTRY_AUTH_TOKEN,

  // Upload a larger set of source maps for prettier stack traces.
  widenClientFileUpload: true,
});
