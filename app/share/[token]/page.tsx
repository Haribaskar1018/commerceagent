import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { ShareView } from "./share-view";

export const metadata: Metadata = {
  title: "Shared Flipkart shortlist",
  description:
    "Four researched Flipkart options and two picks, shared from ShopAgent.",
  // Share pages are unlisted: anyone with the link can read, but search
  // engines should not index someone's shopping shortlist.
  robots: { index: false, follow: false },
  openGraph: {
    title: "Shared Flipkart shortlist · ShopAgent",
    description:
      "Four researched Flipkart options and two picks, shared from ShopAgent.",
    type: "website",
    locale: "en_IN",
  },
};

export default function SharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  return (
    <Suspense fallback={<ShareSkeleton />}>
      <ShareRoute params={params} />
    </Suspense>
  );
}

/**
 * Reading `params` is request data, and the Convex client allocates randomness
 * on construction, so both stay inside a request-time Suspense boundary.
 */
async function ShareRoute({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  await connection();
  const { token } = await params;
  return (
    <ConvexClientProvider>
      <ShareView token={token} />
    </ConvexClientProvider>
  );
}

function ShareSkeleton() {
  return (
    <div className="min-h-dvh bg-background">
      <header className="mx-auto h-16 w-full max-w-5xl px-5 sm:px-8">
        <div className="h-5 w-28 animate-pulse rounded bg-white/[0.05]" />
      </header>
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <div className="h-6 w-40 animate-pulse rounded-full bg-white/[0.05]" />
        <div className="mt-6 h-12 w-3/4 animate-pulse rounded-xl bg-white/[0.05]" />
        <div className="mt-3 h-4 w-2/3 animate-pulse rounded bg-white/[0.04]" />
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl bg-white/[0.03]" />
          <div className="h-72 animate-pulse rounded-2xl bg-white/[0.03]" />
        </div>
      </div>
    </div>
  );
}
