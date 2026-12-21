"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import {
  ArrowRight,
  Check,
  Copy,
  ExternalLink,
  Link2,
  Share2,
  Sparkles,
  Star,
} from "lucide-react";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { Logo } from "@/components/site-logo";
import { Button } from "@/components/ui/button";
import { CartOutcomeBadge } from "@/components/products/cart-outcome-badge";
import { CompareTable } from "@/components/products/compare-table";
import { cn } from "cn";
import { copyText } from "@/lib/clipboard";
import {
  discountPercent,
  formatCompact,
  formatInr,
  parseSpecs,
  pickLabel,
  shortlistToMarkdown,
} from "@/lib/shortlist";

export function ShareView({ token }: { token: string }) {
  const share = useQuery(api.shares.get, { token });

  if (share === undefined) return <ShareLoading />;
  if (share === null) return <ShareMissing />;

  return <SharedShortlist share={share} />;
}

type SharedData = {
  prompt: string;
  endedAt: number;
  sharedAt: number;
  stepCount: number;
  productCount: number;
  products: Doc<"products">[];
};

function SharedShortlist({ share }: { share: SharedData }) {
  const [copied, setCopied] = useState(false);

  const pickIndexes = share.products
    .map((product, index) => ({ product, index }))
    .filter(
      ({ product, index }) =>
        product.recommended ?? (product.rank ?? index + 1) <= 2
    )
    .slice(0, 2);
  const picks =
    pickIndexes.length > 0
      ? pickIndexes
      : share.products.slice(0, 2).map((product) => ({
          product,
          index: share.products.indexOf(product),
        }));

  async function onCopyMarkdown() {
    const ok = await copyText(shortlistToMarkdown(share.products));
    if (!ok) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="relative min-h-dvh overflow-hidden bg-background">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[560px] bg-[radial-gradient(60%_60%_at_50%_0%,rgba(200,255,77,0.075),transparent_72%)]"
      />
      <div
        aria-hidden
        className="dot-grid pointer-events-none absolute inset-x-0 top-0 h-[420px] opacity-40 [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />

      <header className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-5 py-5 sm:px-8">
        <Logo href="/" />
        <Button
          variant="outline"
          size="sm"
          className="rounded-full"
          render={<Link href="/" />}
        >
          <Sparkles className="size-3 text-signal" aria-hidden />
          Try ShopAgent
        </Button>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-5xl px-5 pb-16 sm:px-8">
        {/* Hero */}
        <section className="pt-8 sm:pt-12">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-signal/25 bg-signal/[0.07] px-2.5 py-1 text-foreground">
              <span
                className="size-1.5 rounded-full bg-signal shadow-[0_0_10px_var(--signal)]"
                aria-hidden
              />
              Shared shortlist
            </span>
            <span className="rounded-full border border-white/[0.07] px-2.5 py-1 text-subtle">
              Flipkart · {share.productCount} options researched
            </span>
            <span className="rounded-full border border-white/[0.07] px-2.5 py-1 text-subtle">
              {formatDate(share.endedAt)}
            </span>
          </div>

          <h1 className="display mt-6 max-w-3xl text-[clamp(2rem,5vw,3.25rem)] break-words text-foreground text-balance">
            {share.prompt}
          </h1>
          <p className="mt-4 max-w-2xl text-[14px] leading-relaxed text-muted-foreground sm:text-[15px]">
            ShopAgent opened Flipkart in a real browser, read the listings and
            their product pages, and picked the two options worth your time.
            Prices were live when this run finished.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void onCopyMarkdown()}
              className="h-8 gap-1.5 rounded-full px-3 text-[11.5px]"
            >
              {copied ? (
                <Check className="size-3 text-signal" aria-hidden />
              ) : (
                <Copy className="size-3" aria-hidden />
              )}
              {copied ? "Copied Markdown" : "Copy as Markdown"}
            </Button>
            <span className="inline-flex items-center gap-1.5 text-[11px] text-subtle">
              <Link2 className="size-3" aria-hidden />
              Read-only link · no sign-in needed
            </span>
          </div>
        </section>

        {/* Two picks */}
        <section aria-label="Top picks" className="mt-10">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[10.5px] font-medium tracking-[0.14em] text-subtle uppercase">
                The agent&apos;s picks
              </p>
              <h2 className="display mt-2 text-[clamp(1.5rem,3vw,2rem)] text-foreground">
                Two worth your money.
              </h2>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
            {picks.map(({ product, index }, pickIndex) => (
              <PickCard
                key={product._id}
                product={product}
                label={pickLabel(product, index, share.products)}
                top={pickIndex === 0}
              />
            ))}
          </div>
        </section>

        {/* Full comparison */}
        <section aria-label="All options compared" className="mt-14">
          <p className="text-[10.5px] font-medium tracking-[0.14em] text-subtle uppercase">
            Side by side
          </p>
          <h2 className="display mt-2 text-[clamp(1.5rem,3vw,2rem)] text-foreground">
            All {share.productCount} options compared.
          </h2>
          <p className="mt-3 max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground">
            Price, rating, features and the specifications read from each
            product page — so you can see why the picks won.
          </p>
          <CompareTable products={share.products} className="mt-5" />
        </section>

        {/* CTA */}
        <section className="relative mt-14 overflow-hidden rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.015] p-6 sm:p-8">
          <div
            aria-hidden
            className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-signal/[0.07] blur-3xl"
          />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-lg">
              <p className="inline-flex items-center gap-1.5 text-[10.5px] font-medium tracking-[0.14em] text-signal uppercase">
                <Share2 className="size-3" aria-hidden />
                Your turn
              </p>
              <h2 className="display mt-2 text-[clamp(1.5rem,3vw,2rem)] text-foreground">
                Want a shortlist like this?
              </h2>
              <p className="mt-2.5 text-[13.5px] leading-relaxed text-muted-foreground">
                Describe what you need and your budget. ShopAgent browses
                Flipkart in a real browser, compares four options, and adds its
                two picks to your cart when you ask — while you watch every
                step. It never checks out.
              </p>
            </div>
            <Button
              className="h-10 shrink-0 gap-2 rounded-full px-5 text-[13px]"
              render={<Link href="/" />}
            >
              Open ShopAgent
              <ArrowRight className="size-3.5" aria-hidden />
            </Button>
          </div>
        </section>

        <p className="mt-6 text-center text-[11px] leading-relaxed text-subtle">
          A snapshot from {formatDate(share.endedAt)}. Prices and availability
          change quickly. Cart contents and account details are not part of
          this share, and the owner can revoke the link at any time.
        </p>
      </main>
    </div>
  );
}

function PickCard({
  product,
  label,
  top,
}: {
  product: Doc<"products">;
  label: string;
  top: boolean;
}) {
  const discount = discountPercent(product);
  const specs = parseSpecs(product.specs)
    .filter((line) => line.label)
    .slice(0, 8);

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-2xl border p-5",
        top
          ? "border-signal/25 bg-signal/[0.035]"
          : "border-white/[0.08] bg-white/[0.02]"
      )}
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-medium",
            top
              ? "border-signal/35 bg-signal/10 text-foreground"
              : "border-white/[0.1] bg-white/[0.03] text-muted-foreground"
          )}
        >
          {top ? (
            <span className="size-1 rounded-full bg-signal" aria-hidden />
          ) : null}
          {label}
        </span>
        <CartOutcomeBadge outcome={product.cartOutcome} />
        {product.sponsored ? (
          <span className="rounded border border-white/[0.07] px-1 py-px text-[9.5px] text-subtle uppercase">
            Sponsored
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex gap-4">
        <a
          href={product.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/[0.07] bg-white"
        >
          {product.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-contain"
            />
          ) : (
            <span className="text-[11px] text-black/35">No image</span>
          )}
        </a>

        <div className="min-w-0 flex-1">
          <a
            href={product.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="line-clamp-2 text-[13.5px] leading-snug font-medium text-foreground hover:underline"
          >
            {product.title}
          </a>

          <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="text-[18px] leading-none font-semibold tracking-tight text-foreground">
              {formatInr(product.price)}
            </span>
            {discount && product.mrp ? (
              <>
                <span className="text-[11.5px] text-subtle line-through">
                  {formatInr(product.mrp)}
                </span>
                <span className="text-[11px] font-medium text-signal">
                  {discount}% off
                </span>
              </>
            ) : null}
          </div>

          {product.rating !== undefined ? (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-0.5 rounded border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 text-[10.5px] text-muted-foreground">
                <Star
                  className="size-2.5 fill-current text-foreground"
                  aria-hidden
                />
                <span className="font-medium text-foreground">
                  {product.rating}
                </span>
                {product.reviewCount ? (
                  <span className="text-subtle">
                    ({formatCompact(product.reviewCount)} ratings)
                  </span>
                ) : null}
              </span>
            </div>
          ) : null}
        </div>
      </div>

      {product.rationale ? (
        <p className="mt-4 text-[12.5px] leading-relaxed text-muted-foreground">
          {product.rationale}
        </p>
      ) : null}

      {product.features?.length ? (
        <ul className="mt-3 space-y-1.5">
          {product.features.slice(0, 5).map((feature) => (
            <li
              key={feature}
              className="flex gap-2 text-[12px] leading-relaxed text-muted-foreground"
            >
              <span
                className="mt-[6px] size-1 shrink-0 rounded-full bg-signal"
                aria-hidden
              />
              <span>{feature}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {specs.length > 0 ? (
        <dl className="mt-4 grid grid-cols-1 gap-x-4 gap-y-2 rounded-xl border border-white/[0.06] bg-black/20 p-3 sm:grid-cols-2">
          {specs.map((line) => (
            <div key={line.label} className="min-w-0">
              <dt className="text-[9.5px] font-medium tracking-[0.08em] text-subtle uppercase">
                {line.label}
              </dt>
              <dd className="mt-0.5 text-[11.5px] leading-snug break-words text-muted-foreground">
                {line.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
        <span className="text-[10.5px] text-subtle">
          Researched live on Flipkart
        </span>
        <a
          href={product.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View on Flipkart
          <ExternalLink className="size-3" aria-hidden />
        </a>
      </div>
    </article>
  );
}

function ShareLoading() {
  return (
    <div className="grid min-h-dvh place-items-center bg-background px-5">
      <div className="text-center">
        <div className="mx-auto size-5 animate-spin rounded-full border-2 border-white/15 border-t-signal" />
        <p className="mt-3 text-[12.5px] text-subtle">
          Opening shared shortlist…
        </p>
      </div>
    </div>
  );
}

function ShareMissing() {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-5">
      <div
        aria-hidden
        className="dot-grid pointer-events-none absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
      <div className="relative max-w-sm text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-xl border border-white/10 bg-white/[0.035]">
          <Link2 className="size-5 text-muted-foreground" aria-hidden />
        </span>
        <h1 className="mt-4 text-[16px] font-medium text-foreground">
          This shortlist isn&apos;t available
        </h1>
        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
          The link may have been revoked by its owner, or the conversation was
          deleted. Ask them for a fresh link, or start your own shortlist.
        </p>
        <Button
          className="mt-5 rounded-full"
          render={<Link href="/" />}
        >
          Open ShopAgent
        </Button>
      </div>
    </div>
  );
}

function formatDate(timestamp: number) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(timestamp);
}
