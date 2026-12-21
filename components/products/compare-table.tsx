import { Star } from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import { cn } from "cn";
import {
  buildSpecRows,
  discountPercent,
  formatCompact,
  formatInr,
  pickLabel,
} from "@/lib/shortlist";
import { CartOutcomeBadge } from "./cart-outcome-badge";

// `table-fixed` gives every option column the same width so long titles and
// verdicts wrap instead of stretching the table. The label column stays
// pinned while the option columns scroll sideways on narrow screens.
const LABEL_CELL =
  "sticky left-0 z-10 w-[78px] border-b border-r border-white/[0.06] bg-[#0c0c0f] px-2.5 py-2.5 text-left align-top text-[9.5px] font-medium tracking-[0.1em] text-subtle uppercase";

const VALUE_CELL = "border-b border-white/[0.06] px-2.5 py-2.5 align-top";

/**
 * Side-by-side comparison of the researched options: price, proof, verdict,
 * features and the spec rows shared across the products.
 */
export function CompareTable({
  products,
  className,
}: {
  products: Doc<"products">[];
  className?: string;
}) {
  const specRows = buildSpecRows(products, 10);
  const showCart = products.some((product) => product.cartOutcome);

  const recommended = products.map(
    (product, index) =>
      product.recommended ?? (product.rank ?? index + 1) <= 2
  );

  return (
    <div
      className={cn(
        "overflow-x-auto rounded-xl border border-white/[0.07] bg-white/[0.012]",
        className
      )}
    >
      <table className="w-full min-w-[668px] table-fixed border-collapse text-left align-top">
        <caption className="sr-only">
          Side-by-side comparison of the researched Flipkart options
        </caption>
        <thead>
          <tr>
            <th scope="col" className={cn(LABEL_CELL, "border-t-0")}>
              <span className="sr-only">Attribute</span>
            </th>
            {products.map((product, index) => {
              const rank = product.rank ?? index + 1;
              const isPick = recommended[index];
              return (
                <th
                  key={product._id}
                  scope="col"
                  className={cn(
                    "border-b border-white/[0.06] px-2.5 py-2.5 text-left align-top font-normal",
                    isPick && "bg-signal/[0.028]"
                  )}
                >
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-1.5 py-px text-[9.5px] font-medium",
                        isPick
                          ? "border-signal/30 bg-signal/10 text-foreground"
                          : "border-white/[0.08] text-subtle"
                      )}
                    >
                      {rank === 1 && isPick ? (
                        <span
                          className="size-1 rounded-full bg-signal"
                          aria-hidden
                        />
                      ) : null}
                      {pickLabel(product, index, products)}
                    </span>
                    {product.sponsored ? (
                      <span className="rounded border border-white/[0.07] px-1 py-px text-[9px] text-subtle uppercase">
                        Sponsored
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-2">
                    <span className="grid size-10 place-items-center overflow-hidden rounded-md border border-white/[0.07] bg-white">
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
                        <span className="text-[9px] text-black/35">—</span>
                      )}
                    </span>
                    <a
                      href={product.productUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={product.title}
                      className="mt-2 line-clamp-4 text-[11.5px] leading-snug font-medium break-words text-foreground hover:underline"
                    >
                      {product.title}
                    </a>
                  </div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {/* Price */}
          <tr>
            <th scope="row" className={LABEL_CELL}>
              Price
            </th>
            {products.map((product, index) => {
              const discount = discountPercent(product);
              return (
                <td
                  key={product._id}
                  className={cn(
                    VALUE_CELL,
                    recommended[index] && "bg-signal/[0.028]"
                  )}
                >
                  <div className="text-[13px] font-semibold text-foreground">
                    {formatInr(product.price)}
                  </div>
                  {discount && product.mrp ? (
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                      <span className="text-subtle line-through">
                        {formatInr(product.mrp)}
                      </span>
                      <span className="font-medium text-signal">
                        {discount}% off
                      </span>
                    </div>
                  ) : null}
                </td>
              );
            })}
          </tr>

          {/* Rating */}
          <tr>
            <th scope="row" className={LABEL_CELL}>
              Rating
            </th>
            {products.map((product, index) => (
              <td
                key={product._id}
                className={cn(
                  VALUE_CELL,
                  recommended[index] && "bg-signal/[0.028]"
                )}
              >
                {product.rating !== undefined ? (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-muted-foreground">
                    <Star
                      className="size-3 fill-current text-foreground"
                      aria-hidden
                    />
                    <span className="font-medium text-foreground">
                      {product.rating}
                    </span>
                    {product.reviewCount ? (
                      <span className="text-subtle">
                        ({formatCompact(product.reviewCount)})
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="text-[11px] text-subtle">—</span>
                )}
              </td>
            ))}
          </tr>

          {/* Cart outcome */}
          {showCart ? (
            <tr>
              <th scope="row" className={LABEL_CELL}>
                Cart
              </th>
              {products.map((product, index) => (
                <td
                  key={product._id}
                  className={cn(
                    VALUE_CELL,
                    recommended[index] && "bg-signal/[0.028]"
                  )}
                >
                  {product.cartOutcome ? (
                    <CartOutcomeBadge outcome={product.cartOutcome} />
                  ) : (
                    <span className="text-[11px] text-subtle">—</span>
                  )}
                </td>
              ))}
            </tr>
          ) : null}

          {/* Verdict */}
          <tr>
            <th scope="row" className={LABEL_CELL}>
              Verdict
            </th>
            {products.map((product, index) => (
              <td
                key={product._id}
                className={cn(
                  VALUE_CELL,
                  recommended[index] && "bg-signal/[0.028]"
                )}
              >
                <p className="text-[11px] leading-relaxed break-words text-subtle">
                  {product.rationale ?? "—"}
                </p>
              </td>
            ))}
          </tr>

          {/* Features */}
          <tr>
            <th scope="row" className={LABEL_CELL}>
              Features
            </th>
            {products.map((product, index) => (
              <td
                key={product._id}
                className={cn(
                  VALUE_CELL,
                  recommended[index] && "bg-signal/[0.028]"
                )}
              >
                {product.features?.length ? (
                  <ul className="space-y-1">
                    {product.features.slice(0, 4).map((feature) => (
                      <li
                        key={feature}
                        className="flex gap-1.5 text-[11px] leading-relaxed text-subtle"
                      >
                        <span
                          className="mt-[5px] size-1 shrink-0 rounded-full bg-signal/70"
                          aria-hidden
                        />
                        <span className="min-w-0 break-words">{feature}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <span className="text-[11px] text-subtle">—</span>
                )}
              </td>
            ))}
          </tr>

          {/* Specs */}
          {specRows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className={cn(LABEL_CELL, "normal-case tracking-normal")}>
                {row.label}
              </th>
              {row.values.map((value, index) => (
                <td
                  key={`${row.label}-${products[index]._id}`}
                  className={cn(
                    VALUE_CELL,
                    recommended[index] && "bg-signal/[0.028]"
                  )}
                >
                  <span
                    className={cn(
                      "text-[11px] leading-relaxed break-words",
                      value ? "text-muted-foreground" : "text-subtle"
                    )}
                  >
                    {value ?? "—"}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
