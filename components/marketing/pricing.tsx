import Link from "next/link";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";

export const plans = [
  {
    name: "Beta",
    price: "₹0",
    cadence: "during beta",
    runs: "Unlimited runs",
    perRun: "no card required",
    features: [
      "Unmetered agent runs during beta",
      "Flipkart search and compare",
      "Live view and takeover",
    ],
    cta: "Start free",
    href: "/sign-up",
    highlighted: false,
  },
  {
    name: "Plus",
    price: "₹499",
    cadence: "one-time",
    runs: "40 runs",
    perRun: "₹12.5 per run",
    features: [
      "Everything in Beta",
      "40 runs, never expire",
      "Failed runs refunded",
      "Conversation history",
    ],
    cta: "Join the beta",
    href: "/sign-up",
    highlighted: true,
  },
  {
    name: "Pro",
    price: "₹1,299",
    cadence: "one-time",
    runs: "150 runs",
    perRun: "₹8.7 per run",
    features: [
      "Everything in Plus",
      "150 runs, never expire",
      "Priority run queue",
    ],
    cta: "Join the beta",
    href: "/sign-up?plan=pro",
    highlighted: false,
  },
];

export function Pricing({
  id = "pricing",
  heading = true,
}: {
  id?: string;
  heading?: boolean;
}) {
  return (
    <section id={id} className="scroll-mt-20 mx-auto w-full max-w-6xl px-6 py-20 sm:py-28">
      {heading && (
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">
            Pricing
          </p>
          <h2 className="display mt-4 text-[clamp(2rem,4.2vw,3rem)] text-foreground">
            Free while we build.
          </h2>
          <p className="mt-4 text-[16px] leading-relaxed text-muted-foreground">
            Runs are free and unmetered during the private beta. Paid packs open
            after the beta — one run is one job, no subscription, no expiry.
          </p>
        </div>
      )}

      <div className={"grid grid-cols-1 gap-3 md:grid-cols-3 " + (heading ? "mt-12" : "")}>
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={
              "relative flex flex-col rounded-[14px] p-7 " +
              (plan.highlighted
                ? "border border-signal/35 bg-signal/[0.04] shadow-[0_30px_80px_-40px_rgba(200,255,77,0.25)]"
                : "glass")
            }
          >
            {plan.highlighted && (
              <span className="absolute -top-2.5 left-7 rounded-full bg-signal px-2.5 py-0.5 text-[10.5px] font-medium text-[#08080a]">
                After beta
              </span>
            )}

            <h3 className="text-[14px] font-medium text-foreground">
              {plan.name}
            </h3>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="display text-[2.5rem] text-foreground">
                {plan.price}
              </span>
              <span
                className={
                  "text-[12.5px] " +
                  (plan.highlighted ? "text-muted-foreground" : "text-subtle")
                }
              >
                {plan.cadence}
              </span>
            </div>

            <p className="mt-1 text-[13px] text-muted-foreground">
              <span className="text-foreground">{plan.runs}</span> · {plan.perRun}
            </p>

            <ul className="mt-6 mb-7 flex flex-col gap-2.5">
              {plan.features.map((feature) => (
                <li
                  key={feature}
                  className="flex items-start gap-2 text-[13px] leading-relaxed text-muted-foreground"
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
              size="lg"
              variant={plan.highlighted ? "default" : "outline"}
              className={
                "mt-auto h-11 w-full rounded-full text-[14px] " +
                (plan.highlighted
                  ? ""
                  : "border-white/12 bg-transparent hover:bg-white/[0.05]")
              }
              render={<Link href={plan.href} />}
            >
              {plan.cta}
            </Button>
          </article>
        ))}
      </div>

      <p className="mt-6 text-center text-[12px] text-subtle">
        Paid packs open after the private beta. Prices in INR, inclusive of
        taxes.
      </p>
    </section>
  );
}
