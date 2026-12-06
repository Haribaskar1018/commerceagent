"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useConvexAuth, useMutation, useQuery } from "convex/react";
import { UserButton } from "@clerk/nextjs";
import {
  House,
  Menu,
  MessageSquare,
  Plus,
  Settings,
  Sparkles,
} from "lucide-react";
import {
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Logo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "cn";

export function AppShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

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
      {/* Mobile / tablet navigation. The sidebar only appears at lg. */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className="w-72 gap-0 bg-[#0a0a0d] p-0 data-[side=left]:w-72"
        >
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <SheetDescription className="sr-only">
            Workspace links and conversation history
          </SheetDescription>
          <SidebarContent
            conversations={conversations}
            pathname={pathname}
            onNewChat={() => {
              setMenuOpen(false);
              void onNewChat();
            }}
            onNavigate={() => setMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-white/[0.06] bg-[#0a0a0d] lg:flex">
        <SidebarContent
          conversations={conversations}
          pathname={pathname}
          onNewChat={() => void onNewChat()}
        />
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-white/[0.06] bg-background/80 px-4 backdrop-blur-xl sm:px-6">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon-sm"
              className="lg:hidden"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="size-4" aria-hidden />
            </Button>
            <div className="lg:hidden">
              <Logo href="/" />
            </div>
            <p className="hidden text-[13px] text-muted-foreground lg:block">
              {me?.name ? `Signed in as ${me.name}` : "ShopAgent"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <AccountButton />
          </div>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}

function SidebarContent({
  conversations,
  pathname,
  onNewChat,
  onNavigate,
}: {
  conversations: Doc<"conversations">[] | undefined;
  pathname: string;
  onNewChat: () => void;
  onNavigate?: () => void;
}) {
  const agentActive =
    pathname === "/dashboard" || pathname.startsWith("/chat/");

  return (
    <>
      <div className="flex h-16 items-center px-5">
        <Logo href="/" onClick={onNavigate} />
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

      <nav aria-label="Workspace" className="mt-3 space-y-0.5 px-3">
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-md px-3 py-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
        >
          <House className="size-3.5" aria-hidden />
          Home
        </Link>
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className={cn(
            "flex items-center gap-2 rounded-md px-3 py-2 text-[12.5px] transition-colors",
            agentActive
              ? "bg-white/[0.07] text-foreground"
              : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
          )}
        >
          <Sparkles className="size-3.5" aria-hidden />
          Agent
        </Link>
      </nav>

      <nav
        aria-label="Conversations"
        className="mt-3 flex-1 overflow-y-auto px-2 pb-3"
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
            No conversations yet. Start one — the agent opens a browser only
            when you send a request.
          </p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((conversation) => {
              const active = pathname === `/chat/${conversation._id}`;
              return (
                <li key={conversation._id}>
                  <Link
                    href={`/chat/${conversation._id}`}
                    onClick={onNavigate}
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
        <Link
          href="/settings"
          onClick={onNavigate}
          className="flex items-center gap-2 rounded-md px-3 py-2 text-[12.5px] text-muted-foreground transition-colors hover:bg-white/[0.04] hover:text-foreground"
        >
          <Settings className="size-3.5" aria-hidden />
          Settings
        </Link>
      </div>
    </>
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
