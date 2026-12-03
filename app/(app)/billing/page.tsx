"use client";

import { useQuery } from "convex/react";
import { Check, CreditCard, Sparkles } from "lucide-react";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { cn } from "cn";

const packs = [
  {
    name: "Plus",
    price: "₹499",
    runs: 40,
    perRun: "₹12.5 per run",
    highlighted: true,
    features: ["40 runs, never expire", "Failed runs refunded", "Conversation history"],
  },
  {
    name: "Pro",
    price: "₹1,299",
    runs: 150,
    perRun: "₹8.7 per run",
    highlighted: false,
    features: ["150 runs, never expire", "Priority run queue", "Everything in Plus"],
  },
];

export default function BillingPage() {
  const me = useQuery(api.users.me);

  return (
    <div className="mx-auto w-full max-w-3xl px-6 py-10">
      <p className="text-[11.5px] tracking-[0.14em] text-subtle uppercase">
        Billing
      </p>
      <h1 className="display mt-2 text-[2rem] text-foreground">Buy runs</h1>
      <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">
        One run is one job, however many messages it takes. Runs never expire,
        and failed runs are refunded automatically.
      </p>

      <section className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-white/[0.07] bg-white/[0.015] p-5">
        <div>
          <p className="text-[11px] tracking-[0.12em] text-subtle uppercase">
            Current balance
          </p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="display text-[2.5rem] text-foreground">
              {me?.runsRemaining ?? "—"}
            </span>
            <span className="text-[13px] text-muted-foreground">runs</span>
          </p>
          <p className="mt-1 text-[12.5px] text-subtle">
            Free beta · five runs included
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-signal/25 bg-signal/[0.06] px-3 py-1 text-[11.5px] text-signal">
          <Sparkles className="size-3" aria-hidden />
          Nothing expires
        </span>
      </section>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {packs.map((pack) => (
          <article
            key={pack.name}
            className={cn(
              "flex flex-col rounded-[14px] border p-5",
              pack.highlighted
                ? "border-signal/30 bg-signal/[0.035]"
                : "border-white/[0.07] bg-white/[0.015]"
            )}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[13.5px] font-medium text-foreground">
                {pack.name}
              </h2>
              {pack.highlighted && (
                <span className="rounded-full bg-signal px-2 py-0.5 text-[10px] font-medium text-[#08080a]">
                  Most bought
                </span>
              )}
            </div>

            <p className="mt-4 flex items-baseline gap-2">
              <span className="display text-[2rem] text-foreground">
                {pack.price}
              </span>
              <span className="text-[12px] text-subtle">one-time</span>
            </p>
            <p className="mt-1 text-[12.5px] text-muted-foreground">
              {pack.runs} runs · {pack.perRun}
            </p>

            <ul className="mt-4 mb-5 flex flex-col gap-2">
              {pack.features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2 text-[12.5px] leading-relaxed text-muted-foreground"
                >
                  <Check
                    className="mt-0.5 size-3.5 shrink-0 text-foreground"
                    aria-hidden
                  />
                  {feature}
                </li>
              ))}
            </ul>

            <Button
              disabled
              variant={pack.highlighted ? "default" : "outline"}
              className={cn(
                "mt-auto h-10 w-full rounded-full text-[13px]",
                !pack.highlighted &&
                  "border-white/12 bg-transparent hover:bg-white/[0.05]"
              )}
            >
              Checkout soon
            </Button>
          </article>
        ))}
      </div>

      <p className="mt-5 flex items-start gap-2 rounded-[12px] border border-white/[0.06] bg-white/[0.015] p-4 text-[12px] leading-relaxed text-subtle">
        <CreditCard className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        Razorpay checkout is the next integration. Nothing is charged on this
        page yet.
      </p>
    </div>
  );
}
