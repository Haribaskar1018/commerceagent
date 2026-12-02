import type { Metadata } from "next";
import { Pricing } from "@/components/marketing/pricing";
import { Faq } from "@/components/marketing/faq";
import { Stats } from "@/components/marketing/stats";
import { FinalCta } from "@/components/marketing/footer";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Pay per run. ₹0 for 5 runs, ₹499 for 40, ₹1,299 for 150. Runs never expire and failed runs are refunded.",
};

export default function PricingPage() {
  return (
    <>
      <section className="mx-auto w-full max-w-6xl px-6 pt-20 pb-4 sm:pt-24">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-[12px] tracking-[0.14em] text-subtle uppercase">
            Pricing
          </p>
          <h1 className="display mt-4 text-[clamp(2.5rem,6vw,4rem)] text-foreground">
            Simple enough
            <br />
            <span className="text-muted-foreground">to decide in ten seconds.</span>
          </h1>
          <p className="mt-5 text-[16px] leading-relaxed text-muted-foreground">
            No subscription, no auto-renewal, no expiry. Buy runs when you need
            them.
          </p>
        </div>
      </section>

      <Pricing id="plans" heading={false} />
      <Stats />
      <Faq />
      <FinalCta />
    </>
  );
}
