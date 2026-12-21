"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery } from "convex/react";
import {
  ArrowUp,
  ArrowUpRight,
  History,
  Link2,
  Package,
  Sparkles,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { CartOutcomeBadge } from "@/components/products/cart-outcome-badge";
import { formatInr } from "@/lib/shortlist";

const suggestions = [
  "Wireless headphones under ₹2,000 with good battery",
  "A 27-inch monitor for coding, under ₹15,000",
  "Running shoes, size 9, under ₹3,000",
];

export default function DashboardPage() {
  const router = useRouter();
  const createConversation = useMutation(api.conversations.create);
  const [prompt, setPrompt] = useState("");
  const [pending, setPending] = useState(false);

  async function start(title: string) {
    if (pending || !title.trim()) return;
    setPending(true);
    try {
      const id = await createConversation({ title: title.trim().slice(0, 120) });
      router.push(`/chat/${id}`);
    } catch {
      setPending(false);
    }
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void start(prompt);
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-6 py-16">
      <div className="mx-auto w-full max-w-xl">
        <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-[11.5px] text-muted-foreground">
          <Sparkles className="size-3 text-signal" aria-hidden />
          Ready when you are
        </span>

        <h1 className="display mt-5 text-[clamp(2rem,4.5vw,2.75rem)] text-foreground">
          What should the agent find?
        </h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-muted-foreground">
          Describe the job and the budget. The agent researches the four
          strongest Flipkart options, explains the features and specs, and adds
          its two picks to your cart.
        </p>

        <form
          onSubmit={onSubmit}
          className="mt-8 flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] py-1.5 pr-1.5 pl-4 focus-within:border-white/20"
        >
          <input
            aria-label="Describe what you want to buy"
            placeholder="Wireless headphones under ₹2,000…"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            className="h-9 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-subtle"
          />
          <Button
            type="submit"
            size="icon"
            disabled={pending || !prompt.trim()}
            className="size-9 rounded-full"
            aria-label="Start a run"
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
        </form>

        <div className="mt-6">
          <p className="text-[11.5px] tracking-[0.12em] text-subtle uppercase">
            Try one
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={pending}
                onClick={() => void start(suggestion)}
                className="group flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.06] bg-white/[0.015] px-4 py-3 text-left text-[13.5px] text-muted-foreground transition-colors hover:border-white/12 hover:text-foreground disabled:opacity-60"
              >
                {suggestion}
                <ArrowUp
                  className="size-3.5 rotate-45 text-subtle transition-colors group-hover:text-foreground"
                  aria-hidden
                />
              </button>
            ))}
          </div>
        </div>

        <RecentShortlists />

        <p className="mt-8 text-[12px] text-subtle">
          Runs are unmetered during the private beta. No card required.
        </p>
      </div>
    </div>
  );
}

function RecentShortlists() {
  const recent = useQuery(api.dashboard.recentShortlists, {});

  if (!recent || recent.length === 0) return null;

  return (
    <section aria-label="Recent shortlists" className="mt-8">
      <div className="flex items-center justify-between gap-3">
        <p className="inline-flex items-center gap-1.5 text-[11.5px] tracking-[0.12em] text-subtle uppercase">
          <History className="size-3" aria-hidden />
          Recent shortlists
        </p>
        <span className="text-[11px] text-subtle">
          {recent.length === 1 ? "1 finished run" : `${recent.length} finished runs`}
        </span>
      </div>

      <div className="mt-3 space-y-2">
        {recent.map((item, index) => (
          <Link
            key={item.runId}
            href={`/chat/${item.conversationId}`}
            className="group flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.015] p-2.5 pr-3 transition-colors hover:border-white/12 hover:bg-white/[0.03]"
          >
            <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/[0.07] bg-white">
              {item.topPick.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.topPick.imageUrl}
                  alt=""
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  className="size-full object-contain"
                />
              ) : (
                <Package className="size-4 text-black/30" aria-hidden />
              )}
            </span>

            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-[12.5px] font-medium text-foreground">
                  {item.title}
                </span>
                {index === 0 ? (
                  <span className="shrink-0 rounded-full border border-signal/25 bg-signal/[0.07] px-1.5 py-px text-[9.5px] text-foreground">
                    Latest
                  </span>
                ) : null}
                {item.shared ? (
                  <Link2
                    className="size-3 shrink-0 text-subtle"
                    aria-label="Shared with a link"
                  />
                ) : null}
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-subtle">
                <span className="text-muted-foreground">
                  {item.topPick.title}
                </span>
                <span className="font-medium text-foreground">
                  {formatInr(item.topPick.price)}
                </span>
                <span>
                  {item.productCount} options · {formatShortDate(item.endedAt)}
                </span>
                <CartOutcomeBadge outcome={item.topPick.cartOutcome} />
              </span>
            </span>

            <ArrowUpRight
              className="size-3.5 shrink-0 text-subtle transition-colors group-hover:text-foreground"
              aria-hidden
            />
          </Link>
        ))}
      </div>
    </section>
  );
}

function formatShortDate(timestamp: number) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
  }).format(timestamp);
}
