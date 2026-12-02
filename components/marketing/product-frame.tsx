import { ArrowUp, Check, Lock, Search, Sparkles } from "lucide-react";

const steps = [
  { label: "Opened Flipkart search", done: true },
  { label: "Read 40 listings", done: true },
  { label: "Filtered under ₹2,000", done: true },
  { label: "Ranking by rating and reviews", done: false },
];

const picks = [
  { name: "Noise Buds VS102", price: "₹899", note: "50h playtime" },
  { name: "TRIGGR Trinity 3", price: "₹1,099", note: "Dual pairing" },
  { name: "boAt Rockerz 430", price: "₹1,299", note: "60h battery" },
];

/** The floating split-screen mockup: chat on the left, live browser on the right. */
export function ProductFrame() {
  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div
        aria-hidden
        className="pointer-events-none absolute -inset-x-10 -top-16 bottom-0 -z-10 bg-[radial-gradient(60%_50%_at_50%_0%,rgba(200,255,77,0.10),transparent_70%)]"
      />

      <div className="glass overflow-hidden rounded-[14px] shadow-[0_40px_120px_-40px_rgba(0,0,0,0.9)]">
        {/* window chrome */}
        <div className="flex h-11 items-center gap-3 border-b border-white/[0.06] px-4">
          <div className="flex gap-1.5" aria-hidden>
            <span className="size-2.5 rounded-full bg-white/12" />
            <span className="size-2.5 rounded-full bg-white/12" />
            <span className="size-2.5 rounded-full bg-white/12" />
          </div>
          <div className="mx-auto flex h-6 max-w-xs flex-1 items-center justify-center gap-1.5 rounded-full border border-white/[0.06] bg-black/30 px-3">
            <Lock className="size-2.5 text-subtle" aria-hidden />
            <span className="truncate font-mono text-[10.5px] text-subtle">
              shopagent.in/chat/wireless-headphones
            </span>
          </div>
          <span className="hidden items-center gap-1.5 text-[10.5px] text-subtle sm:flex">
            <span className="size-1.5 animate-pulse rounded-full bg-signal" />
            live
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_1.25fr]">
          {/* Chat pane */}
          <div className="flex flex-col gap-4 border-b border-white/[0.06] p-5 md:border-b-0 md:border-r">
            <div className="flex items-center gap-2 text-[11px] tracking-wide text-subtle uppercase">
              <Sparkles className="size-3" aria-hidden />
              Agent
            </div>

            <div className="ml-auto max-w-[85%] rounded-[14px] rounded-br-[4px] bg-white/[0.07] px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground">
              Wireless headphones under ₹2,000. Good battery, decent mic.
            </div>

            <ul className="space-y-2">
              {steps.map((step) => (
                <li
                  key={step.label}
                  className="flex items-center gap-2.5 text-[12px] text-muted-foreground"
                >
                  <span
                    className={
                      step.done
                        ? "grid size-4 place-items-center rounded-full bg-white/10 text-foreground"
                        : "grid size-4 place-items-center rounded-full border border-signal/50 text-signal"
                    }
                  >
                    {step.done ? (
                      <Check className="size-2.5" aria-hidden />
                    ) : (
                      <span className="size-1.5 animate-pulse rounded-full bg-signal" />
                    )}
                  </span>
                  {step.label}
                </li>
              ))}
            </ul>

            <div className="mt-auto rounded-[12px] border border-white/[0.06] bg-black/20 p-3.5">
              <p className="text-[12.5px] leading-relaxed text-muted-foreground">
                Three worth it. The Noise wins on price, boAt on battery, TRIGGR
                splits the difference.
              </p>
              <div className="mt-3 flex flex-col gap-1.5">
                {picks.map((pick) => (
                  <div
                    key={pick.name}
                    className="flex items-center justify-between gap-3 text-[12px]"
                  >
                    <span className="truncate text-foreground">{pick.name}</span>
                    <span className="shrink-0 text-right">
                      <span className="font-medium text-foreground">
                        {pick.price}
                      </span>
                      <span className="ml-1.5 text-[10.5px] text-subtle">
                        {pick.note}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 rounded-full border border-white/[0.07] bg-black/25 px-3.5 py-2">
              <span className="text-[11.5px] text-subtle">
                Ask a follow-up…
              </span>
              <span className="ml-auto grid size-5 place-items-center rounded-full bg-white/[0.08]">
                <ArrowUp className="size-3 text-foreground" aria-hidden />
              </span>
            </div>
          </div>

          {/* Browser pane */}
          <div className="bg-[#0a0a0d]">
            <div className="flex items-center gap-2 border-b border-white/[0.06] px-4 py-2.5">
              <Search className="size-3 text-subtle" aria-hidden />
              <span className="text-[11.5px] text-muted-foreground">
                wireless headphones under 2000
              </span>
              <span className="ml-auto rounded-full border border-white/[0.08] px-2 py-0.5 text-[10px] text-subtle">
                flipkart.com
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className={
                    "overflow-hidden rounded-[10px] border border-white/[0.06] " +
                    (i < 3 ? "bg-white/[0.025]" : "bg-white/[0.014]")
                  }
                >
                  <div
                    className="aspect-square w-full"
                    style={{
                      background:
                        i === 0
                          ? "linear-gradient(140deg,#1c2429,#0f1416 60%,#2a3336)"
                          : i === 1
                            ? "linear-gradient(140deg,#241d29,#12101a 65%,#2e2537)"
                            : i === 2
                              ? "linear-gradient(140deg,#20241c,#11140f 65%,#2b3326)"
                              : "linear-gradient(140deg,#17171b,#0d0d10)",
                    }}
                  />
                  <div className="space-y-1.5 p-2">
                    <div className="h-1.5 w-4/5 rounded-full bg-white/12" />
                    <div className="h-1.5 w-2/5 rounded-full bg-white/[0.08]" />
                    {i < 3 && (
                      <div className="flex items-center gap-1 pt-0.5">
                        <div className="h-1.5 w-8 rounded-full bg-white/20" />
                        <div className="h-1.5 w-5 rounded-full bg-signal/40" />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5">
              <span className="text-[10.5px] text-subtle">
                Every click visible. Nothing hidden.
              </span>
              <span className="rounded-full bg-signal/12 px-2 py-0.5 text-[10px] font-medium text-signal">
                You can take over
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
