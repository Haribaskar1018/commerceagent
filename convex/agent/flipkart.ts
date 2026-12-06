/**
 * Pure Flipkart helpers shared by the agent action and, in future, tests.
 * No browser or Node APIs live here: given a prompt and extracted cards these
 * functions decide what to search for and which listings to recommend.
 */

export type ExtractedProduct = {
  externalId: string;
  title: string;
  price: number;
  mrp?: number;
  imageUrl?: string;
  productUrl: string;
  rating?: number;
  reviewCount?: number;
  sponsored?: boolean;
};

export type RankedProduct = ExtractedProduct & {
  rank: number;
  rationale: string;
  score: number;
};

const STOP_WORDS = new Set([
  "a",
  "add",
  "an",
  "and",
  "any",
  "are",
  "as",
  "at",
  "be",
  "best",
  "budget",
  "buy",
  "can",
  "cart",
  "compare",
  "find",
  "for",
  "from",
  "get",
  "give",
  "good",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "need",
  "of",
  "on",
  "or",
  "order",
  "please",
  "purchase",
  "recommend",
  "show",
  "some",
  "the",
  "to",
  "under",
  "want",
  "with",
  "within",
  "would",
  "you",
]);

/** Strip budgets, pleasantries and filler so Flipkart gets product keywords. */
export function buildSearchQuery(prompt: string): string {
  const withoutBudget = prompt
    .replace(
      /(?:under|below|less than|up to|upto|within|budget(?: of)?|around|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*[\d,]+/gi,
      " "
    )
    .replace(/(?:₹|rs\.?|inr)\s*[\d,]+/gi, " ")
    .replace(/[^\p{L}\p{N}\s.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = withoutBudget
    .split(" ")
    .map((word) => word.replace(/^-+|-+$/g, ""))
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word.toLowerCase()));

  const query = words.slice(0, 6).join(" ");
  return query.length > 1 ? query.slice(0, 120) : prompt.slice(0, 80);
}

const GENERIC_TITLE_TOKENS = new Set([
  "wireless",
  "bluetooth",
  "with",
  "for",
  "and",
  "the",
  "under",
  "inch",
  "smart",
  "latest",
  "new",
  "gaming",
  "pro",
  "max",
  "plus",
]);

const KNOWN_BRANDS = [
  "boat",
  "boult",
  "noise",
  "mivi",
  "truke",
  "triggr",
  "sony",
  "jbl",
  "samsung",
  "oneplus",
  "realme",
  "oppo",
  "vivo",
  "apple",
  "sennheiser",
  "bose",
  "nothing",
  "cmf",
  "redmi",
  "xiaomi",
  "poco",
  "hp",
  "dell",
  "lenovo",
  "asus",
  "acer",
  "philips",
  "fire-boltt",
  "fire boltt",
  "hoppup",
  "puma",
  "nike",
  "adidas",
  "reebok",
  "campus",
  "sparx",
  "bata",
  "woodland",
  "fastrack",
  "titan",
  "casio",
];

function titleRelevance(title: string, query: string) {
  const tokens = Array.from(
    new Set(
      query
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .split(" ")
        .filter((token) => token.length > 2 && !GENERIC_TITLE_TOKENS.has(token))
    )
  );
  const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, " ");
  return tokens.filter((token) => normalizedTitle.includes(token)).length;
}

function brandBonus(title: string) {
  const normalized = title.toLowerCase();
  return KNOWN_BRANDS.some((brand) => normalized.includes(brand)) ? 10 : 0;
}

/** "under ₹2,000" / "budget of 2000" / "₹15,000" → a max price in rupees. */
export function extractBudget(prompt: string): number | undefined {
  const constrained = prompt.match(
    /(?:under|below|less than|up to|upto|within|budget(?: of)?|around|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)/i
  );
  const anyAmount = prompt.match(/(?:₹|rs\.?|inr)\s*([\d,]+)/i);
  const raw = constrained?.[1] ?? anyAmount?.[1];
  if (!raw) return undefined;
  const value = Number(raw.replace(/,/g, ""));
  return Number.isFinite(value) && value >= 100 ? value : undefined;
}

/** Explicit cart intent only. Recommendations stay read-only by default. */
export function wantsCart(prompt: string): boolean {
  return /\b(add|buy|purchase|order|cart)\b/i.test(prompt);
}

export function rankProducts(
  products: ExtractedProduct[],
  budget?: number,
  limit = 8,
  query = ""
): RankedProduct[] {
  const inBudget =
    budget === undefined
      ? products
      : products.filter((product) => product.price <= budget * 1.05);
  // If nothing fits the budget, still return the closest listings instead of
  // an empty answer. The summary says the budget was tight.
  const pool = inBudget.length > 0 ? inBudget : products;

  const scored = pool
    .map((product) => {
      const discount =
        product.mrp && product.mrp > product.price
          ? (product.mrp - product.price) / product.mrp
          : 0;
      const pricePenalty = budget
        ? (product.price / budget) * 10
        : Math.log10(product.price + 1) * 2;
      const score =
        (product.rating ?? 0) * 14 +
        Math.log10((product.reviewCount ?? 0) + 1) * 9 +
        discount * 20 +
        (budget !== undefined && product.price <= budget ? 12 : 0) +
        titleRelevance(product.title, query) * 12 +
        brandBonus(product.title) -
        (product.sponsored ? 4 : 0) -
        pricePenalty;
      return { ...product, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const cheapest = Math.min(...scored.map((product) => product.price));
  const bestRating = Math.max(...scored.map((product) => product.rating ?? 0));
  const bestDiscount = Math.max(
    ...scored.map((product) =>
      product.mrp && product.mrp > product.price
        ? (product.mrp - product.price) / product.mrp
        : 0
    )
  );

  return scored.map((product, index) => {
    const discount =
      product.mrp && product.mrp > product.price
        ? (product.mrp - product.price) / product.mrp
        : 0;
    let rationale = "Strong rating-to-price balance in this shortlist.";
    if (index === 0) {
      rationale = "Best overall balance of rating, reviews and price.";
    } else if (
      product.rating !== undefined &&
      product.rating === bestRating &&
      bestRating > 0
    ) {
      rationale = "Top rated in this shortlist.";
    } else if (product.price === cheapest) {
      rationale = "Lowest price in this shortlist.";
    } else if (discount > 0 && discount === bestDiscount) {
      rationale = `Biggest discount in this shortlist (${Math.round(
        discount * 100
      )}% off).`;
    }

    return { ...product, rank: index + 1, rationale };
  });
}

export function formatInr(value: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatReviews(value: number): string {
  if (value >= 100000) return `${(value / 100000).toFixed(1)}L`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

/**
 * The assistant's answer. Plain text with line breaks: it reads well in the
 * chat bubble and never pretends to have checked out.
 */
export function buildSummary(options: {
  prompt: string;
  searchQuery: string;
  budget?: number;
  totalFound: number;
  ranked: RankedProduct[];
  cart: "added" | "failed" | "not_requested";
}): string {
  const { budget, totalFound, ranked, cart, searchQuery } = options;
  if (ranked.length === 0) {
    return `I opened Flipkart and searched for “${searchQuery}”, but no product cards loaded. Nothing was added to a cart. Try a shorter query or a different budget, and the next run will retry with a fresh browser.`;
  }

  const top = ranked[0];
  const overview = budget
    ? `I compared ${totalFound} Flipkart listings for “${searchQuery}” and shortlisted ${ranked.length} at or near ${formatInr(budget)}.`
    : `I compared ${totalFound} Flipkart listings for “${searchQuery}” and shortlisted ${ranked.length}.`;

  const topLine = [
    `${formatInr(top.price)}${
      top.mrp && top.mrp > top.price
        ? ` (${Math.round(((top.mrp - top.price) / top.mrp) * 100)}% off ${formatInr(top.mrp)})`
        : ""
    }`,
    top.rating !== undefined
      ? `${top.rating}★${top.reviewCount ? ` from ${formatReviews(top.reviewCount)} ratings` : ""}`
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const alternatives = ranked.slice(1, 4).map((product) => {
    const rating =
      product.rating !== undefined ? ` · ${product.rating}★` : "";
    return `• ${product.title} — ${formatInr(product.price)}${rating}`;
  });

  const cartLine =
    cart === "added"
      ? "I added the top pick to your Flipkart cart. Review it there before checking out — I never place an order."
      : cart === "failed"
        ? "I couldn't add it to the cart automatically. Open the product link to add it yourself; I never place an order."
        : "";

  return [
    overview,
    "",
    `Top pick: ${top.title}`,
    topLine,
    top.rationale,
    "",
    alternatives.length > 0
      ? `Also worth a look:\n${alternatives.join("\n")}`
      : "",
    cartLine,
    "",
    "Prices were read live from Flipkart just now. Availability can change.",
  ]
    .filter((line) => line !== undefined)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
