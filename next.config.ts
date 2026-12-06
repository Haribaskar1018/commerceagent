import type { NextConfig } from "next";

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

export default nextConfig;
