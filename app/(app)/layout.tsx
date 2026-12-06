import { Suspense, type ReactNode } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { ConvexClientProvider } from "@/components/convex-client-provider";
import { AppShell } from "@/components/app/app-shell";
import { Logo } from "@/components/site-logo";

/**
 * The proxy already redirects anonymous visitors. This server-side check is
 * defence in depth: never rely on the edge layer alone for authorization.
 *
 * `auth()` reads request data, so under Cache Components it must live inside
 * Suspense. The fallback is the only part prerendered.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShellSkeleton />}>
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <ConvexClientProvider>
      <AppShell>{children}</AppShell>
    </ConvexClientProvider>
  );
}

function AppShellSkeleton() {
  return (
    <div className="flex min-h-dvh bg-background">
      <aside className="hidden w-64 shrink-0 border-r border-white/[0.06] bg-[#0a0a0d] lg:block">
        <div className="flex h-16 items-center px-5">
          <Logo />
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center border-b border-white/[0.06] px-6">
          <div className="h-4 w-32 animate-pulse rounded bg-white/[0.05]" />
        </header>
        <div className="flex flex-1 items-center justify-center">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-white/15 border-t-signal" />
        </div>
      </div>
    </div>
  );
}


