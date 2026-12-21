/**
 * Pure helpers shared by the workspace shortlist, the public share page and
 * the Markdown export. No React or network access lives here.
 */

export type CartOutcome =
  | "added"
  | "already-in-cart"
  | "buy-now-only"
  | "failed";

export const CART_OUTCOME_LABEL: Record<CartOutcome, string> = {
  added: "Added to cart",
  "already-in-cart": "Already in cart",
  "buy-now-only": "Buy now only",
  failed: "Couldn't add to cart",
};

export type ShortlistProductLike = {
  title: string;
  price: number;
  mrp?: number;
  rating?: number;
  reviewCount?: number;
  productUrl: string;
  rationale?: string;
  features?: string[];
  specs?: string[];
  recommended?: boolean;
  rank?: number;
  cartOutcome?: CartOutcome;
};

export type SpecLine = { label: string; value: string };
export type SpecRow = { label: string; values: Array<string | null> };

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

const compact = new Intl.NumberFormat("en-IN", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatInr(value: number): string {
  return inr.format(value);
}

export function formatCompact(value: number): string {
  return compact.format(value);
}

export function discountPercent(product: {
  price: number;
  mrp?: number;
}): number | null {
  if (!product.mrp || product.mrp <= product.price) return null;
  return Math.round(((product.mrp - product.price) / product.mrp) * 100);
}

/** Splits Flipkart's "Label: Value" spec lines at the first colon. */
export function parseSpecs(specs?: string[]): SpecLine[] {
  const out: SpecLine[] = [];
  for (const raw of specs ?? []) {
    const text = raw.replace(/\s+/g, " ").trim();
    if (!text) continue;
    const colon = text.indexOf(":");
    if (colon < 0) {
      out.push({ label: "", value: text });
      continue;
    }
    if (colon === 0) continue;
    const label = text.slice(0, colon).trim();
    const value = text.slice(colon + 1).trim();
    if (!label || !value) continue;
    out.push({ label, value });
  }
  return out;
}

/**
 * Builds a comparison matrix of spec labels across products. Shared specs
 * float to the top so shoppers can scan what is actually different; caps at
 * `maxRows` to keep the table readable.
 */
export function buildSpecRows(
  products: Array<{ specs?: string[] }>,
  maxRows = 10
): SpecRow[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  const maps = products.map((product) => {
    const map = new Map<string, string>();
    for (const line of parseSpecs(product.specs)) {
      if (!line.label) continue;
      const key = line.label.toLowerCase();
      if (!map.has(key)) map.set(key, line.value);
      if (!seen.has(key)) {
        seen.add(key);
        labels.push(line.label);
      }
    }
    return map;
  });

  return labels
    .map((label) => ({
      label,
      values: maps.map((map) => map.get(label.toLowerCase()) ?? null),
    }))
    .sort(
      (a, b) =>
        b.values.filter(Boolean).length - a.values.filter(Boolean).length
    )
    .slice(0, maxRows);
}

/** "Top pick" / "Runner-up" / "Option 3" for a shortlist row. */
export function pickLabel(
  product: Pick<
    ShortlistProductLike,
    "recommended" | "rank"
  >,
  index: number,
  all: Array<Pick<ShortlistProductLike, "recommended" | "rank">>
): string {
  const isRecommended = (
    item: Pick<ShortlistProductLike, "recommended" | "rank">,
    i: number
  ) => item.recommended ?? (item.rank ?? i + 1) <= 2;

  const pickPosition = all
    .map((item, i) => ({
      i,
      rank: item.rank ?? i + 1,
      recommended: isRecommended(item, i),
    }))
    .filter((entry) => entry.recommended)
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .findIndex((entry) => entry.i === index);

  if (pickPosition === 0) return "Top pick";
  if (pickPosition === 1) return "Runner-up";
  return `Option ${product.rank ?? index + 1}`;
}

/** A portable Markdown summary of the shortlist for notes, chats and docs. */
export function shortlistToMarkdown(
  products: ShortlistProductLike[]
): string {
  const lines: string[] = [
    "# ShopAgent shortlist",
    "",
    "_Researched live on Flipkart. Prices and availability can change._",
    "",
  ];

  products.forEach((product, index) => {
    const label = pickLabel(product, index, products);
    lines.push(`## ${label}: ${product.title}`);

    const pricing = [formatInr(product.price)];
    const discount = discountPercent(product);
    if (discount && product.mrp) {
      pricing.push(`MRP ${formatInr(product.mrp)} (${discount}% off)`);
    }
    lines.push(`- Price: ${pricing.join(" · ")}`);

    if (product.rating !== undefined) {
      lines.push(
        `- Rating: ${product.rating}★${
          product.reviewCount
            ? ` (${formatCompact(product.reviewCount)} ratings)`
            : ""
        }`
      );
    }
    if (product.rationale) lines.push(`- Why: ${product.rationale}`);
    if (product.features?.length) {
      lines.push(`- Features: ${product.features.slice(0, 5).join(" · ")}`);
    }
    if (product.specs?.length) {
      lines.push(`- Specs: ${product.specs.slice(0, 10).join(" · ")}`);
    }
    if (product.cartOutcome) {
      lines.push(`- Cart: ${CART_OUTCOME_LABEL[product.cartOutcome]}`);
    }
    lines.push(`- Link: ${product.productUrl}`);
    lines.push("");
  });

  return lines.join("\n").trimEnd() + "\n";
}
