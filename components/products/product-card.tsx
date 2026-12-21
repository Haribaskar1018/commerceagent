import { ChevronDown, ExternalLink, Package, Star } from "lucide-react";
import { cn } from "cn";
import type { Doc } from "@/convex/_generated/dataModel";
import { formatCompact, formatInr } from "@/lib/shortlist";
import { CartOutcomeBadge } from "./cart-outcome-badge";

export function ProductCard({
  product,
  total,
}: {
  product: Doc<"products">;
  total: number;
}) {
  const rank = product.rank ?? total;
  const recommended = product.recommended ?? rank <= 2;
  const discount =
    product.mrp && product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : null;

  return (
    <article
      className={cn(
        "rounded-xl border p-3 transition-colors",
        recommended
          ? "border-signal/25 bg-signal/[0.035]"
          : "border-white/[0.07] bg-white/[0.02]"
      )}
    >
      <div className="flex gap-3">
        <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-lg border border-white/[0.07] bg-white">
          {product.imageUrl ? (
            // Flipkart images are remote; a plain img avoids optimizer cost.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.imageUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-contain"
            />
          ) : (
            <Package className="size-5 text-black/30" aria-hidden />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[10px] font-medium",
                recommended
                  ? "border-signal/30 bg-signal/10 text-foreground"
                  : "border-white/[0.08] text-subtle"
              )}
            >
              {rank === 1 ? (
                <>
                  <span
                    className="size-1 rounded-full bg-signal"
                    aria-hidden
                  />
                  Top pick
                </>
              ) : recommended ? (
                "Recommended"
              ) : (
                `#${rank}`
              )}
            </span>
            <CartOutcomeBadge outcome={product.cartOutcome} />
            {product.sponsored ? (
              <span className="rounded border border-white/[0.07] px-1 py-px text-[9.5px] text-subtle uppercase">
                Sponsored
              </span>
            ) : null}
          </div>

          <a
            href={product.productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group/link mt-1.5 flex items-start gap-1 text-[12.5px] leading-snug font-medium text-foreground hover:underline"
          >
            <span className="line-clamp-2">{product.title}</span>
            <ExternalLink
              className="mt-[3px] size-3 shrink-0 text-subtle transition-colors group-hover/link:text-foreground"
              aria-hidden
            />
          </a>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-semibold text-foreground">
              {formatInr(product.price)}
            </span>
            {product.mrp && product.mrp > product.price ? (
              <span className="text-[11px] text-subtle line-through">
                {formatInr(product.mrp)}
              </span>
            ) : null}
            {discount ? (
              <span className="text-[10.5px] font-medium text-signal">
                {discount}% off
              </span>
            ) : null}
            {product.rating !== undefined ? (
              <span className="inline-flex items-center gap-0.5 rounded border border-white/[0.08] bg-white/[0.03] px-1 py-px text-[10.5px] text-muted-foreground">
                <Star
                  className="size-2.5 fill-current text-foreground"
                  aria-hidden
                />
                {product.rating}
                {product.reviewCount ? (
                  <span className="text-subtle">
                    ({formatCompact(product.reviewCount)})
                  </span>
                ) : null}
              </span>
            ) : null}
          </div>

          {product.rationale ? (
            <p className="mt-1.5 text-[11px] leading-relaxed text-subtle">
              {product.rationale}
            </p>
          ) : null}

          {product.features?.length ? (
            <ul className="mt-1.5 space-y-0.5">
              {product.features.slice(0, 5).map((feature) => (
                <li
                  key={feature}
                  className="flex gap-1.5 text-[11px] leading-relaxed text-subtle"
                >
                  <span
                    className="mt-[5px] size-1 shrink-0 rounded-full bg-signal/70"
                    aria-hidden
                  />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
          ) : null}

          {product.specs?.length ? (
            <details className="group mt-2 rounded-lg border border-white/[0.06] bg-white/[0.015] open:bg-white/[0.025]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-2.5 py-1.5 text-[10px] text-subtle transition-colors hover:text-muted-foreground [&::-webkit-details-marker]:hidden">
                <span className="font-medium tracking-[0.1em] uppercase">
                  Specs
                </span>
                <span className="inline-flex items-center gap-1">
                  {product.specs.length} from the product page
                  <ChevronDown
                    className="size-3 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </span>
              </summary>
              <ul className="space-y-1 border-t border-white/[0.05] px-2.5 py-2">
                {product.specs.map((spec) => (
                  <li
                    key={spec}
                    className="text-[10.5px] leading-relaxed text-subtle"
                  >
                    {spec}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      </div>
    </article>
  );
}
