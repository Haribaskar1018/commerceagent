"use client";

import {
  ExternalLink,
  Hand,
  Loader2,
  Lock,
  Monitor,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

type RunStatus = Doc<"runs">["status"] | null;

const STATUS_LABEL: Record<Exclude<RunStatus, null>, string> = {
  queued: "Queued",
  running: "Agent acting",
  awaiting_human: "Waiting for you",
  done: "Run complete",
  failed: "Run failed",
  cancelled: "Run cancelled",
};

export function LiveView({
  url,
  status,
  local,
  onResume,
  onCancel,
  action,
}: {
  url: string | null;
  status: RunStatus;
  local: boolean;
  onResume: () => void;
  onCancel: () => void;
  action: "resume" | "cancel" | null;
}) {
  const active =
    status === "queued" ||
    status === "running" ||
    status === "awaiting_human";
  const awaitingHuman = status === "awaiting_human";

  return (
    <section
      aria-label="Live browser"
      className="flex min-h-0 flex-1 flex-col bg-[#070709]"
    >
      {/* Browser chrome */}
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
        {url ? (
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-signal/30 bg-signal/10 px-2 py-0.5 text-[10.5px] text-foreground">
              <span className="size-1 rounded-full bg-signal" aria-hidden />
              Live
            </span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] px-2 py-1 text-[10.5px] text-muted-foreground transition-colors hover:bg-white/[0.05] hover:text-foreground"
            >
              <ExternalLink className="size-3" aria-hidden />
              Full screen
            </a>
          </div>
        ) : (
          <span className="shrink-0 rounded-full border border-white/[0.08] px-2 py-0.5 text-[10.5px] text-subtle">
            {local ? "Local" : "Preview"}
          </span>
        )}
      </div>

      {/* Takeover banner */}
      {awaitingHuman ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-signal/20 bg-signal/[0.06] px-3 py-2.5">
          <Hand className="size-4 shrink-0 text-signal" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-medium text-foreground">
              Flipkart needs you
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
              {local
                ? "Log in or clear the OTP in the Chrome window on this computer, then resume the agent."
                : "Log in or clear the OTP in the browser, then resume the agent."}
            </p>
          </div>
          <Button
            size="sm"
            onClick={onResume}
            disabled={action === "resume"}
            className="h-7 shrink-0 gap-1.5 rounded-full px-3 text-[11.5px]"
          >
            {action === "resume" ? (
              <Loader2 className="size-3 animate-spin" aria-hidden />
            ) : (
              <RotateCw className="size-3" aria-hidden />
            )}
            Resume agent
          </Button>
        </div>
      ) : null}

      {/* Session surface */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-[#0b0b0e]">
        {local ? (
          <IdleState status={status} local />
        ) : url ? (
          <iframe
            title="Live Flipkart browser"
            src={url}
            sandbox="allow-same-origin allow-scripts"
            allow="clipboard-read; clipboard-write"
            className="size-full border-0 bg-white"
          />
        ) : (
          <IdleState status={status} />
        )}
      </div>

      {/* Session footer */}
      <div className="flex h-9 shrink-0 items-center justify-between gap-2 border-t border-white/[0.06] px-3 text-[11px] text-subtle">
        <span className="inline-flex items-center gap-1.5">
          <span
            className={cn(
              "size-1.5 rounded-full",
              active ? "bg-signal" : "bg-white/20"
            )}
            aria-hidden
          />
          {status ? STATUS_LABEL[status] : "Session idle"}
        </span>

        <div className="flex items-center gap-2">
          {active ? (
            <button
              type="button"
              onClick={onCancel}
              disabled={action === "cancel"}
              className="rounded px-1.5 py-0.5 text-[10.5px] text-subtle transition-colors hover:bg-white/[0.05] hover:text-foreground disabled:opacity-50"
            >
              {action === "cancel" ? "Stopping…" : "Stop run"}
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}

function IdleState({
  status,
  local = false,
}: {
  status: RunStatus;
  local?: boolean;
}) {
  const copy = local
    ? status === "queued" || status === "running"
      ? {
          title: "Opening Chrome on this computer",
          body: "A Chrome window is opening on your machine. The agent will drive it from here.",
          icon: Loader2,
          spin: true,
        }
      : status === "awaiting_human"
        ? {
            title: "Chrome is waiting for you",
            body: "Use the Chrome window on this computer to log in or clear the OTP, then press Resume agent.",
            icon: Hand,
            spin: false,
          }
        : status === "done"
          ? {
              title: "Chrome closed after the run",
              body: "The shortlist and summary are in the chat. You can close the Chrome window.",
              icon: Monitor,
              spin: false,
            }
          : status === "failed" || status === "cancelled"
            ? {
                title: "No local session",
                body: "This run ended. Start another request to open Chrome again.",
                icon: ShieldCheck,
                spin: false,
              }
            : {
                title: "No local session yet",
                body: "When a run starts, Chrome opens on this computer. You see every click, and the run pauses for you at login or OTP.",
                icon: Monitor,
                spin: false,
              }
    : status === "queued" || status === "running"
      ? {
          title: "Opening your browser",
          body: "The live view appears as soon as Browserbase finishes starting the session.",
          icon: Loader2,
          spin: true,
        }
      : status === "done"
        ? {
            title: "Session ended",
            body: "The browser closed after the run. The shortlist and summary are in the chat.",
            icon: Monitor,
            spin: false,
          }
        : status === "failed" || status === "cancelled"
          ? {
              title: "No live session",
              body: "This run ended. Start another request to open a fresh browser.",
              icon: ShieldCheck,
              spin: false,
            }
          : {
              title: "No live session yet",
              body: "When a run starts, a real Flipkart browser appears here. You see every click, and the run pauses for you at login or OTP.",
              icon: Monitor,
              spin: false,
            };

  const Icon = copy.icon;

  return (
    <div className="dot-grid relative flex size-full items-center justify-center overflow-hidden p-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#0b0b0e_78%)]" />
      <div className="relative max-w-sm text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.035]">
          <Icon
            className={cn(
              "size-5 text-muted-foreground",
              copy.spin && "animate-spin"
            )}
            aria-hidden
          />
        </span>
        <h2 className="mt-4 text-[15px] font-medium text-foreground">
          {copy.title}
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          {copy.body}
        </p>
      </div>
    </div>
  );
}
