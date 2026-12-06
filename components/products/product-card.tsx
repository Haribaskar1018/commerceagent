import { Package, Star } from "lucide-react";
import { cn } from "cn";
import type { Doc } from "@/convex/_generated/dataModel";

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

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
          <div className="flex items-center gap-1.5">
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
            className="mt-1.5 line-clamp-2 text-[12.5px] leading-snug font-medium text-foreground hover:underline"
          >
            {product.title}
          </a>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[13px] font-semibold text-foreground">
              {inr.format(product.price)}
            </span>
            {product.mrp && product.mrp > product.price ? (
              <span className="text-[11px] text-subtle line-through">
                {inr.format(product.mrp)}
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
                    ({compact.format(product.reviewCount)})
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
              {product.features.slice(0, 4).map((feature) => (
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
        </div>
      </div>
    </article>
  );
}
