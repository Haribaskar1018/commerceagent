"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import {
  ArrowUp,
  CircleHelp,
  Lock,
  MessageSquare,
  Monitor,
  Search,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

/** Convex document IDs are 32 lowercase base32 characters. */
const CONVEX_ID = /^[a-z0-9]{32}$/;

const plannedSteps = [
  { icon: Search, label: "Search Flipkart for the request" },
  { icon: Monitor, label: "Compare prices, ratings and reviews" },
  { icon: ShoppingCart, label: "Add the best match to your cart" },
];

export function ChatView({ conversationId }: { conversationId: string }) {
  const validId = CONVEX_ID.test(conversationId);
  const conversation = useQuery(
    api.conversations.get,
    validId
      ? { conversationId: conversationId as Id<"conversations"> }
      : "skip"
  );
  const [pane, setPane] = useState<"chat" | "browser">("chat");

  if (!validId) return <ConversationMissing />;
  if (conversation === undefined) return <ConversationLoading />;
  if (conversation === null) return <ConversationMissing />;

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      {/* Mobile: one pane at a time. Desktop shows both side by side. */}
      <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] p-2 lg:hidden">
        <button
          type="button"
          role="tab"
          aria-selected={pane === "chat"}
          aria-controls="chat-pane"
          onClick={() => setPane("chat")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[12.5px] transition-colors",
            pane === "chat"
              ? "bg-white/[0.07] text-foreground"
              : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
          )}
        >
          <MessageSquare className="size-3.5" aria-hidden />
          Chat
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pane === "browser"}
          aria-controls="browser-pane"
          onClick={() => setPane("browser")}
          className={cn(
            "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-2 text-[12.5px] transition-colors",
            pane === "browser"
              ? "bg-white/[0.07] text-foreground"
              : "text-muted-foreground hover:bg-white/[0.04] hover:text-foreground"
          )}
        >
          <Monitor className="size-3.5" aria-hidden />
          Browser
          <span className="ml-0.5 rounded-full border border-white/10 px-1.5 py-px text-[10px] text-subtle">
            Preview
          </span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Conversation */}
        <section
          id="chat-pane"
          aria-label="Conversation"
          className={cn(
            "min-h-0 flex-1 flex-col lg:flex lg:max-w-[46%] lg:border-r lg:border-white/[0.06]",
            pane === "chat" ? "flex" : "hidden"
          )}
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-5">
            <div className="min-w-0">
              <h1 className="truncate text-[13.5px] font-medium text-foreground">
                {conversation.title}
              </h1>
              <p className="mt-0.5 text-[11px] text-subtle">
                Not started · 0 steps
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[10.5px] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-white/25" aria-hidden />
              Draft
            </span>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
            <div className="flex items-start justify-end">
              <div className="max-w-[88%] rounded-2xl rounded-br-md border border-white/[0.08] bg-white/[0.05] px-4 py-3 text-[13.5px] leading-relaxed text-foreground">
                {conversation.title}
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <span
                aria-hidden
                className="mt-1 grid size-7 shrink-0 place-items-center rounded-[8px] border border-white/12 bg-white/[0.04]"
              >
                <span className="size-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal)]" />
              </span>
              <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
                <p className="text-[13.5px] leading-relaxed text-muted-foreground">
                  This conversation is saved. The agent loop isn&apos;t wired up
                  yet, so no browser session has opened and no run has been
                  charged.
                </p>

                <div className="mt-4 space-y-2">
                  <p className="text-[10.5px] font-medium tracking-[0.12em] text-subtle uppercase">
                    Planned
                  </p>
                  {plannedSteps.map((step) => {
                    const Icon = step.icon;
                    return (
                      <div
                        key={step.label}
                        className="flex items-center gap-2.5 text-[12.5px] text-muted-foreground"
                      >
                        <Icon className="size-3.5 shrink-0 text-subtle" aria-hidden />
                        {step.label}
                      </div>
                    );
                  })}
                </div>

                <p className="mt-4 flex items-center gap-1.5 text-[11.5px] text-subtle">
                  <Sparkles className="size-3 text-signal" aria-hidden />
                  Next: Browserbase live view + Stagehand actions
                </p>
              </div>
            </div>
          </div>

          <div className="shrink-0 border-t border-white/[0.06] p-3.5">
            <div className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.02] py-1.5 pr-1.5 pl-4">
              <input
                aria-label="Follow-up message"
                placeholder="Follow-ups unlock when the agent is live"
                disabled
                className="h-9 flex-1 bg-transparent text-[13.5px] text-foreground outline-none placeholder:text-subtle disabled:cursor-not-allowed"
              />
              <Button
                type="button"
                size="icon"
                disabled
                className="size-9 rounded-full"
                aria-label="Send follow-up"
              >
                <ArrowUp className="size-4" aria-hidden />
              </Button>
            </div>
            <p className="mt-2 px-1 text-[11px] text-subtle">
              Runs are charged only when the agent opens a browser.
            </p>
          </div>
        </section>

        {/* Live browser */}
        <section
          id="browser-pane"
          aria-label="Live browser preview"
          className={cn(
            "min-h-0 flex-1 flex-col bg-[#070709] lg:flex",
            pane === "browser" ? "flex" : "hidden"
          )}
        >
          <div className="flex h-12 shrink-0 items-center gap-2 border-b border-white/[0.06] px-3">
            <span className="flex items-center gap-1.5 pl-1" aria-hidden>
              <span className="size-2 rounded-full bg-white/12" />
              <span className="size-2 rounded-full bg-white/12" />
              <span className="size-2 rounded-full bg-white/12" />
            </span>
            <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-[11.5px] text-subtle">
              <Lock className="size-3 shrink-0" aria-hidden />
              <span className="truncate">flipkart.com</span>
            </div>
            <span className="shrink-0 rounded-full border border-white/[0.08] px-2 py-0.5 text-[10.5px] text-subtle">
              Preview
            </span>
          </div>

          <div className="dot-grid relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-8">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#070709_78%)]" />
            <div className="relative max-w-sm text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.035]">
                <Monitor className="size-5 text-muted-foreground" aria-hidden />
              </span>
              <h2 className="mt-4 text-[15px] font-medium text-foreground">
                No live session yet
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
                When a run starts, a real Flipkart browser appears here. You see
                every click, and the run pauses for you at login or OTP.
              </p>
            </div>
          </div>

          <div className="grid shrink-0 gap-2 border-t border-white/[0.06] p-3 sm:grid-cols-2">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="text-[12px] font-medium text-foreground">
                Live view
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-subtle">
                Watch the agent search, compare and add to cart.
              </p>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="flex items-center gap-1.5 text-[12px] font-medium text-foreground">
                <ShieldCheck className="size-3.5 text-signal" aria-hidden />
                Human takeover
              </p>
              <p className="mt-1 text-[11.5px] leading-relaxed text-subtle">
                Log in or clear an OTP yourself. Credentials never touch our
                servers.
              </p>
            </div>
          </div>

          <div className="flex h-9 shrink-0 items-center justify-between border-t border-white/[0.06] px-3 text-[11px] text-subtle">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-1.5 rounded-full bg-white/20" aria-hidden />
              Session idle
            </span>
            <span>0 runs charged</span>
          </div>
        </section>
      </div>
    </div>
  );
}

function ConversationLoading() {
  return (
    <div className="flex h-[calc(100dvh-4rem)] items-center justify-center">
      <div className="text-center">
        <div className="mx-auto h-5 w-5 animate-spin rounded-full border-2 border-white/15 border-t-signal" />
        <p className="mt-3 text-[12.5px] text-subtle">Opening conversation…</p>
      </div>
    </div>
  );
}

function ConversationMissing() {
  return (
    <div className="grid h-[calc(100dvh-4rem)] place-items-center px-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.035]">
          <CircleHelp className="size-5 text-muted-foreground" aria-hidden />
        </span>
        <h1 className="mt-4 text-[15px] font-medium text-foreground">
          Conversation not found
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          It may have been deleted, or it belongs to another account.
        </p>
        <Button
          className="mt-5 rounded-full"
          render={<Link href="/dashboard" />}
        >
          Back to dashboard
        </Button>
      </div>
    </div>
  );
}
