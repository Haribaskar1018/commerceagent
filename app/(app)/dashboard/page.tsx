"use client";

import { useRouter } from "next/navigation";
import { useMutation } from "convex/react";
import { ArrowUp, Sparkles } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";

const suggestions = [
  "Wireless headphones under ₹2,000 with good battery",
  "A 27-inch monitor for coding, under ₹15,000",
  "Running shoes, size 9, under ₹3,000",
];

export default function DashboardPage() {
  const router = useRouter();
  const createConversation = useMutation(api.conversations.create);

  async function start(title: string) {
    const id = await createConversation({ title: title.slice(0, 120) });
    router.push(`/chat/${id}`);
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
          Describe the job and the budget. It searches Flipkart in a browser you
          can watch, and stops for you at logins.
        </p>

        <div className="mt-8 flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] py-1.5 pr-1.5 pl-4">
          <input
            aria-label="Describe what you want to buy"
            placeholder="Wireless headphones under ₹2,000…"
            className="h-9 flex-1 bg-transparent text-[14px] text-foreground outline-none placeholder:text-subtle"
            onKeyDown={(event) => {
              if (event.key === "Enter" && event.currentTarget.value.trim()) {
                void start(event.currentTarget.value.trim());
              }
            }}
          />
          <Button
            size="icon"
            className="size-9 rounded-full"
            aria-label="Start a run"
            onClick={(event) => {
              const input = event.currentTarget.parentElement?.querySelector(
                "input"
              );
              if (input?.value.trim()) void start(input.value.trim());
            }}
          >
            <ArrowUp className="size-4" aria-hidden />
          </Button>
        </div>

        <div className="mt-6">
          <p className="text-[11.5px] tracking-[0.12em] text-subtle uppercase">
            Try one
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => void start(suggestion)}
                className="group flex items-center justify-between gap-3 rounded-[10px] border border-white/[0.06] bg-white/[0.015] px-4 py-3 text-left text-[13.5px] text-muted-foreground transition-colors hover:border-white/12 hover:text-foreground"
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

        <p className="mt-8 text-[12px] text-subtle">
          A run is only charged when the agent opens a browser. Failed runs are
          refunded.
        </p>
      </div>
    </div>
  );
}
