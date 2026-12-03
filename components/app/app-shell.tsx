"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { UserButton } from "@clerk/nextjs";
import { MessageSquare, Plus, Settings, Sparkles } from "lucide-react";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { api } from "@/convex/_generated/api";
import { Logo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const { isAuthenticated } = useConvexAuth();
  const me = useQuery(api.users.me);
  const conversations = useQuery(api.conversations.list, {});
  const createConversation = useMutation(api.conversations.create);
  const ensureUser = useMutation(api.users.ensure);

  // Convex needs a moment to exchange Clerk's token. Only then can a mutation
  // carry an identity; the call is idempotent, so a retry is harmless.
  useEffect(() => {
    if (!isAuthenticated) return;
    void ensureUser({}).catch(() => {});
  }, [isAuthenticated, ensureUser]);

  async function onNewChat() {
    const id = await createConversation({});
    router.push(`/chat/${id}`);
  }

  return (
    <div className="flex min-h-dvh bg-background">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0a0a0d] md:flex">
        <div className="flex h-16 items-center px-5">
          <Logo href="/dashboard" />
        </div>

        <div className="px-3">
          <Button
            onClick={onNewChat}
            size="sm"
            className="h-9 w-full justify-start gap-2 rounded-[10px] px-3 text-[13px]"
          >
            <Plus className="size-4" aria-hidden />
            New conversation
          </Button>
        </div>

        <nav
          aria-label="Conversations"
          className="mt-4 flex-1 overflow-y-auto px-2 pb-3"
        >
          {conversations === undefined ? (
            <ul className="space-y-1 px-1">
              {[0, 1, 2].map((i) => (
                <li
                  key={i}
                  className="h-8 animate-pulse rounded-md bg-white/[0.04]"
                />
              ))}
            </ul>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-6 text-[12.5px] leading-relaxed text-subtle">
              No conversations yet. Start one — it costs a run only when the
              agent opens a browser.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {conversations.map((conversation) => {
                const active = pathname === `/chat/${conversation._id}`;
                return (
                  <li key={conversation._id}>
                    <Link
                      href={`/chat/${conversation._id}`}
                      className={cn(
                        "flex items-center gap-2 rounded-md px-3 py-2 text-[13px] transition-colors",
                        active
                          ? "bg-white/[0.07] text-foreground"
                          : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
                      )}
                    >
                      <MessageSquare
                        className="size-3.5 shrink-0 opacity-60"
                        aria-hidden
                      />
                      <span className="truncate">{conversation.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <div className="border-t border-white/[0.06] p-3">
          <div className="mb-2 flex items-center justify-between rounded-[10px] border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
            <span className="text-[12px] text-muted-foreground">Runs left</span>
            <span className="text-[13px] font-medium text-foreground">
              {me?.runsRemaining ?? "—"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Link
              href="/settings"
              className="flex flex-1 items-center gap-2 rounded-md px-3 py-2 text-[12.5px] text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
            >
              <Settings className="size-3.5" aria-hidden />
              Settings
            </Link>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-white/[0.06] bg-background/80 px-6 backdrop-blur-xl">
          <div className="md:hidden">
            <Logo href="/dashboard" />
          </div>
          <p className="hidden text-[13px] text-muted-foreground md:block">
            {me?.name ? `Signed in as ${me.name}` : "ShopAgent"}
          </p>

          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[11.5px] text-muted-foreground">
              <Sparkles className="size-3 text-signal" aria-hidden />
              {me ? `${me.runsRemaining} runs` : "—"}
            </span>
            <Button
              size="sm"
              variant="outline"
              className="hidden h-8 rounded-full border-white/12 bg-transparent px-3.5 text-[12.5px] hover:bg-white/[0.05] sm:inline-flex"
              render={<Link href="/billing" />}
            >
              Buy runs
            </Button>
            <AccountButton />
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}

/**
 * Clerk mounts its user button imperatively, so it must not appear in the
 * server-rendered tree. `useSyncExternalStore` returns the server snapshot
 * (false) during hydration, then flips to true on the client without writing
 * state from an effect.
 */
const subscribeToHydration = () => () => {};

function AccountButton() {
  const mounted = useSyncExternalStore(
    subscribeToHydration,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <span
        aria-hidden
        className="size-7 rounded-full border border-white/[0.08] bg-white/[0.04]"
      />
    );
  }
  return <UserButton />;
}
