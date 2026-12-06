import {
  Camera,
  Check,
  Globe,
  Hand,
  MousePointerClick,
  Search,
  ScanText,
  Type,
} from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { cn } from "cn";

const ICONS = {
  navigate: Globe,
  search: Search,
  extract: ScanText,
  click: MousePointerClick,
  type: Type,
  screenshot: Camera,
  human_takeover: Hand,
  done: Check,
} as const;

function duration(ms: number | undefined) {
  if (ms === undefined) return null;
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function StepTimeline({
  steps,
  active,
  awaitingHuman,
}: {
  steps: Doc<"runSteps">[];
  active: boolean;
  awaitingHuman: boolean;
}) {
  if (steps.length === 0) return null;

  return (
    <ol className="mt-3">
      {steps.map((step, index) => {
        const Icon = ICONS[step.type] ?? Check;
        const last = index === steps.length - 1;
        const working = last && active && !awaitingHuman;
        const waiting = last && awaitingHuman;

        return (
          <li key={step._id} className="relative flex gap-2.5 pb-2.5 last:pb-0">
            {index < steps.length - 1 ? (
              <span
                aria-hidden
                className="absolute top-5 left-[9px] h-[calc(100%-12px)] w-px bg-white/[0.07]"
              />
            ) : null}

            <span
              className={cn(
                "relative z-10 mt-0.5 grid size-[19px] shrink-0 place-items-center rounded-full border",
                working || waiting
                  ? "border-signal/40 bg-signal/10"
                  : "border-white/[0.08] bg-[#0c0c10]"
              )}
            >
              {working ? (
                <span
                  className="size-1.5 animate-pulse rounded-full bg-signal"
                  aria-hidden
                />
              ) : (
                <Icon
                  className={cn(
                    "size-2.5",
                    waiting ? "text-signal" : "text-subtle"
                  )}
                  aria-hidden
                />
              )}
            </span>

            <div className="min-w-0 flex-1 pt-px">
              <p
                className={cn(
                  "text-[11.5px] leading-snug",
                  working || waiting ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.summary}
              </p>
              {step.durationMs !== undefined ? (
                <p className="mt-0.5 text-[10px] text-subtle">
                  {duration(step.durationMs)}
                </p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
