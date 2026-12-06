"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import {
  CircleHelp,
  Hand,
  MessageSquare,
  Monitor,
  Sparkles,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { Composer } from "@/components/chat/composer";
import { StepTimeline } from "@/components/chat/step-timeline";
import { ProductCard } from "@/components/products/product-card";
import { LiveView } from "@/components/browser/live-view";
import { cn } from "cn";

/** Convex document IDs are 32 lowercase base32 characters. */
const CONVEX_ID = /^[a-z0-9]{32}$/;

export function ChatView({
  conversationId,
  localAgent,
}: {
  conversationId: string;
  localAgent: boolean;
}) {
  const validId = CONVEX_ID.test(conversationId);
  const detail = useQuery(
    api.chat.detail,
    validId ? { conversationId: conversationId as Id<"conversations"> } : "skip"
  );

  const startRun = useMutation(api.runs.start);
  const requestResume = useMutation(api.runs.requestResume);
  const requestCancel = useMutation(api.runs.requestCancel);

  const [paneChoice, setPaneChoice] = useState<"chat" | "browser" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [action, setAction] = useState<"resume" | "cancel" | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const autoStarted = useRef(false);

  const run = detail?.latestRun ?? null;
  const steps = detail?.steps ?? [];
  const products = detail?.products ?? [];
  const active =
    run?.status === "queued" ||
    run?.status === "running" ||
    run?.status === "awaiting_human";
  const awaitingHuman = run?.status === "awaiting_human";

  // Takeover opens the browser by default; any explicit tab choice wins until
  // the component unmounts.
  const pane = paneChoice ?? (awaitingHuman ? "browser" : "chat");
  const setPane = (next: "chat" | "browser") => setPaneChoice(next);

  const startBrowserRun = useCallback(
    async (prompt: string) => {
      if (!detail) return null;
      const runId = await startRun({
        conversationId: detail.conversation._id,
        prompt,
        runner: localAgent ? "local" : "cloud",
      });
      if (!localAgent) return runId;

      try {
        const response = await fetch("/api/local-run", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ runId }),
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(
            payload?.error ?? "The local browser could not start."
          );
        }
      } catch (cause) {
        // The run is queued; cancelling it stops the browser immediately.
        await requestCancel({ runId }).catch(() => {});
        throw cause;
      }
      return runId;
    },
    [detail, localAgent, requestCancel, startRun]
  );

  // A conversation created from the dashboard arrives with its first request
  // as the title and no messages. Start that run once, in place.
  useEffect(() => {
    if (!detail || autoStarted.current) return;
    if (detail.messages.length > 0 || detail.latestRun) return;

    const prompt = detail.conversation.title.trim();
    if (!prompt || prompt === "New conversation") return;

    autoStarted.current = true;
    void startBrowserRun(prompt).catch((cause: unknown) => {
      const message = readableError(cause);
      if (!message.includes("One run at a time")) setError(message);
    });
  }, [detail, startBrowserRun]);

  // Keep the newest step or message in view.
  useEffect(() => {
    if (!detail) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [detail, detail?.messages.length, detail?.steps.length, run?.status]);

  async function onSend(prompt: string) {
    if (!detail) return;
    setError(null);
    try {
      await startBrowserRun(prompt);
      setPane("chat");
    } catch (cause) {
      setError(readableError(cause));
    }
  }

  async function onResume() {
    if (!run) return;
    setError(null);
    setAction("resume");
    try {
      await requestResume({ runId: run._id });
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setAction(null);
    }
  }

  async function onCancel() {
    if (!run) return;
    setError(null);
    setAction("cancel");
    try {
      await requestCancel({ runId: run._id });
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setAction(null);
    }
  }

  if (!validId) return <ConversationMissing />;
  if (detail === undefined) return <ConversationLoading />;
  if (detail === null) return <ConversationMissing />;

  const status = statusMeta(run?.status ?? null);

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden">
      {/* Below 600px: one pane at a time. From 600px up: both side by side. */}
      <div className="flex shrink-0 items-center gap-1 border-b border-white/[0.06] p-2 min-[600px]:hidden">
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
          <span
            className={cn(
              "ml-0.5 rounded-full border px-1.5 py-px text-[10px]",
              run?.runner === "local" || run?.liveViewUrl
                ? "border-signal/30 bg-signal/10 text-foreground"
                : "border-white/10 text-subtle"
            )}
          >
            {run?.runner === "local"
              ? "Local"
              : run?.liveViewUrl
                ? "Live"
                : "Preview"}
          </span>
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col min-[600px]:flex-row">
        {/* Conversation */}
        <section
          id="chat-pane"
          aria-label="Conversation"
          className={cn(
            "min-h-0 flex-1 flex-col min-[600px]:flex min-[600px]:max-w-[46%] min-[600px]:border-r min-[600px]:border-white/[0.06]",
            pane === "chat" ? "flex" : "hidden"
          )}
        >
          <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-5">
            <div className="min-w-0">
              <h1 className="truncate text-[13.5px] font-medium text-foreground">
                {detail.conversation.title}
              </h1>
              <p className="mt-0.5 truncate text-[11px] text-subtle">
                {headerMeta(run, steps.length)}
              </p>
            </div>
            <span
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px]",
                status.className
              )}
            >
              <span
                className={cn("size-1.5 rounded-full", status.dot)}
                aria-hidden
              />
              {status.label}
            </span>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6">
            {detail.messages.length === 0 && !active ? (
              <EmptyConversation />
            ) : (
              detail.messages.map((message) => (
                <MessageBubble key={message._id} message={message} />
              ))
            )}

            {active && run ? (
              <WorkingBubble
                run={run}
                steps={steps}
                awaitingHuman={awaitingHuman}
                local={run.runner === "local"}
                onOpenBrowser={() => setPane("browser")}
              />
            ) : null}

            {!active && run && steps.length > 0 ? (
              <ActivityPanel steps={steps} />
            ) : null}

            {products.length > 0 ? (
              <div className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[10.5px] font-medium tracking-[0.12em] text-subtle uppercase">
                    Shortlist
                  </p>
                  <span className="text-[10.5px] text-subtle">
                    {products.length} researched · features + live prices
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  {products.map((product) => (
                    <ProductCard
                      key={product._id}
                      product={product}
                      total={products.length}
                    />
                  ))}
                </div>
              </div>
            ) : null}

            <div ref={bottomRef} />
          </div>

          <Composer
            disabled={Boolean(active)}
            disabledLabel={
              awaitingHuman
                ? "Take over in the browser, then resume the agent."
                : "The agent is working — follow-ups unlock when it finishes."
            }
            error={error}
            onSubmit={onSend}
          />
        </section>

        {/* Live browser */}
        <div
          id="browser-pane"
          className={cn(
            "min-h-0 flex-1 flex-col min-[600px]:flex",
            pane === "browser" ? "flex" : "hidden"
          )}
        >
          <LiveView
            url={run?.liveViewUrl ?? null}
            status={run?.status ?? null}
            local={run?.runner === "local"}
            onResume={() => void onResume()}
            onCancel={() => void onCancel()}
            action={action}
          />
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: Doc<"messages"> }) {
  if (message.role === "user") {
    return (
      <div className="mt-4 flex justify-end first:mt-0">
        <div className="max-w-[88%] rounded-2xl rounded-br-md border border-white/[0.08] bg-white/[0.05] px-4 py-3 text-[13.5px] leading-relaxed whitespace-pre-wrap text-foreground">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="mt-6 flex gap-3">
      <AgentMark />
      <div className="min-w-0 flex-1">
        <div className="rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
          <p className="text-[13.5px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
            {message.content}
          </p>
        </div>
        <p className="mt-1.5 pl-1 text-[10px] text-subtle">
          {formatTime(message.createdAt)}
        </p>
      </div>
    </div>
  );
}

function WorkingBubble({
  run,
  steps,
  awaitingHuman,
  local,
  onOpenBrowser,
}: {
  run: Doc<"runs">;
  steps: Doc<"runSteps">[];
  awaitingHuman: boolean;
  local: boolean;
  onOpenBrowser: () => void;
}) {
  const title = awaitingHuman
    ? "I need you in the browser"
    : run.status === "queued"
      ? local
        ? "Opening Chrome on this computer"
        : "Starting a private Flipkart browser"
      : "Working in the live browser";

  const body = awaitingHuman
    ? local
      ? "Log in or clear the OTP in the Chrome window on this computer, then press Resume agent. Credentials never touch ShopAgent."
      : "Log in or clear the OTP on Flipkart, then press Resume agent. Credentials never touch ShopAgent."
    : run.status === "queued"
      ? local
        ? "Chrome is starting on this computer. The agent drives the window while you watch."
        : "This usually takes a few seconds. The live view appears as soon as the session is ready."
      : "Searching, reading listings and comparing prices. You can watch every step.";

  return (
    <div className="mt-6 flex gap-3">
      <AgentMark live />
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-white/[0.07] bg-white/[0.02] px-4 py-3.5">
        <p className="text-[13.5px] leading-relaxed font-medium text-foreground">
          {title}
        </p>
        <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
          {body}
        </p>

        <StepTimeline
          steps={steps}
          active
          awaitingHuman={awaitingHuman}
        />

        {awaitingHuman ? (
          <Button
            size="sm"
            onClick={onOpenBrowser}
            className="mt-3 h-7 gap-1.5 rounded-full px-3 text-[11.5px]"
          >
            <Hand className="size-3" aria-hidden />
            Open browser
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function ActivityPanel({ steps }: { steps: Doc<"runSteps">[] }) {
  return (
    <div className="mt-6 rounded-xl border border-white/[0.06] bg-white/[0.015] p-3.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10.5px] font-medium tracking-[0.12em] text-subtle uppercase">
          Agent activity
        </p>
        <span className="text-[10.5px] text-subtle">
          {steps.length} {steps.length === 1 ? "step" : "steps"}
        </span>
      </div>
      <StepTimeline steps={steps} active={false} awaitingHuman={false} />
    </div>
  );
}

function EmptyConversation() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <span className="grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.035]">
        <Sparkles className="size-5 text-signal" aria-hidden />
      </span>
      <h2 className="mt-4 text-[15px] font-medium text-foreground">
        What should I find?
      </h2>
      <p className="mt-2 max-w-xs text-[13px] leading-relaxed text-muted-foreground">
        I&apos;ll open Flipkart in a real browser, research the four strongest
        options, and put my two picks in your cart so you can choose. Runs are
        unmetered during the private beta.
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-[11px] text-subtle">
        <span className="rounded-full border border-white/[0.07] px-2 py-1">
          Wireless headphones under ₹2,000
        </span>
        <span className="rounded-full border border-white/[0.07] px-2 py-1">
          A 27-inch monitor under ₹15,000
        </span>
      </div>
    </div>
  );
}

function AgentMark({ live = false }: { live?: boolean }) {
  return (
    <span
      aria-hidden
      className="mt-1 grid size-7 shrink-0 place-items-center rounded-[8px] border border-white/12 bg-white/[0.04]"
    >
      <span
        className={cn(
          "size-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal)]",
          live && "animate-pulse"
        )}
      />
    </span>
  );
}

function headerMeta(run: Doc<"runs"> | null, stepCount: number) {
  if (!run) return "Not started · no browser session";
  if (run.status === "queued") return "Queued · browser opening";
  if (run.status === "running") {
    return `${stepCount} ${stepCount === 1 ? "step" : "steps"} · agent working`;
  }
  if (run.status === "awaiting_human") return "Paused for you · login or OTP";
  if (run.status === "done") {
    return `${stepCount} ${stepCount === 1 ? "step" : "steps"} · results saved`;
  }
  if (run.status === "cancelled") return "Cancelled";
  return "Failed";
}

function statusMeta(status: Doc<"runs">["status"] | null) {
  switch (status) {
    case "queued":
      return {
        label: "Starting",
        className: "border-white/[0.08] bg-white/[0.03] text-muted-foreground",
        dot: "bg-white/30 animate-pulse",
      };
    case "running":
      return {
        label: "Live",
        className: "border-signal/30 bg-signal/10 text-foreground",
        dot: "bg-signal animate-pulse",
      };
    case "awaiting_human":
      return {
        label: "Needs you",
        className: "border-signal/30 bg-signal/10 text-foreground",
        dot: "bg-signal",
      };
    case "done":
      return {
        label: "Done",
        className: "border-white/[0.08] bg-white/[0.03] text-muted-foreground",
        dot: "bg-white/30",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        className: "border-white/[0.08] bg-white/[0.03] text-muted-foreground",
        dot: "bg-white/25",
      };
    case "failed":
      return {
        label: "Failed",
        className: "border-red-400/20 bg-red-400/[0.05] text-red-200/80",
        dot: "bg-red-400/60",
      };
    default:
      return {
        label: "Draft",
        className: "border-white/[0.08] bg-white/[0.03] text-muted-foreground",
        dot: "bg-white/25",
      };
  }
}

function formatTime(timestamp: number) {
  return new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  }).format(timestamp);
}

function readableError(error: unknown) {
  if (error instanceof ConvexError) {
    const data = error.data as { code?: string; message?: string } | undefined;
    switch (data?.code) {
      case "ACTIVE_RUN":
        return "One run at a time. Wait for the current browser to finish.";
      case "INVALID_PROMPT":
        return data.message ?? "Ask for something a little longer.";
      default:
        return data?.message ?? "The run could not start.";
    }
  }
  if (error instanceof Error) return error.message;
  return "The run could not start.";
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
