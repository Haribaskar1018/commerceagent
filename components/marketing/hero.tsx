import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ProductFrame } from "@/components/marketing/product-frame";

export function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden className="dot-grid absolute inset-0 -z-20 opacity-[0.35]" />
      <div
        aria-hidden
        className="absolute inset-x-0 top-0 -z-10 h-[560px] bg-[radial-gradient(55%_60%_at_50%_0%,rgba(200,255,77,0.07),transparent_75%)]"
      />

      <div className="mx-auto w-full max-w-6xl px-6 pt-20 pb-16 sm:pt-28">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.09] bg-white/[0.03] px-3 py-1 text-[12px] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-signal" aria-hidden />
            Private beta · unmetered runs, no card
          </span>

          <h1 className="display mt-7 text-[clamp(2.75rem,7.5vw,5.25rem)] text-foreground">
            An agent that shops
            <br />
            <span className="text-muted-foreground">Flipkart for you.</span>
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-[17px] leading-relaxed text-muted-foreground">
            Describe what you need. ShopAgent searches Flipkart, researches
            four real options, compares them side by side, and puts its two
            picks in your cart — while you watch every click and take over when
            it needs you.
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <Button
              size="lg"
              className="h-12 rounded-full px-6 text-[15px] font-medium"
              render={<Link href="/sign-up" />}
            >
              Start shopping
              <ArrowRight className="ml-1.5 size-4" aria-hidden />
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-12 rounded-full border-white/12 bg-transparent px-6 text-[15px] hover:bg-white/[0.05]"
              render={<Link href="/#product" />}
            >
              See how it works
            </Button>
          </div>

          <p className="mt-4 text-[12.5px] text-subtle">
            No autonomous checkout. You confirm every purchase.
          </p>
        </div>

        <div className="mt-16 sm:mt-20">
          <ProductFrame />
        </div>
      </div>
    </section>
  );
}
