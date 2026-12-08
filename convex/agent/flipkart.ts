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
  /** Short, human-readable feature bullets from the product page. */
  features?: string[];
  /** "Name: Value" lines from the specifications panel. */
  specs?: string[];
  /** Raw feature/spec lines before pairing, used for the research prompt. */
  highlights?: string[];
  recommended?: boolean;
};

const STOP_WORDS = new Set([
  "a",
  "add",
  "an",
  "and",
  "any",
  "anything",
  "are",
  "as",
  "at",
  "be",
  "best",
  "both",
  "budget",
  "buy",
  "can",
  "cart",
  "checkout",
  "choose",
  "compare",
  "deep",
  "details",
  "do",
  "don",
  "doesn",
  "explain",
  "features",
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
  "just",
  "list",
  "me",
  "my",
  "need",
  "no",
  "not",
  "nothing",
  "of",
  "on",
  "only",
  "option",
  "options",
  "or",
  "order",
  "pick",
  "picks",
  "please",
  "purchase",
  "read",
  "recommend",
  "research",
  "show",
  "some",
  "specs",
  "the",
  "them",
  "to",
  "top",
  "two",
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
    .map((word) => word.replace(/^[.-]+|[.-]+$/g, ""))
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

/**
 * The core workflow ends with a cart the human can review. Research-only
 * requests opt out explicitly, so a plain "find me X" still leaves the two
 * recommended picks in the cart for the shopper to choose from.
 */
export function wantsCart(prompt: string): boolean {
  if (
    /\b(?:no|don'?t|do not)\s+(?:add|buy|order)\b|\bjust\s+(?:show|compare|research)\b|\bread[- ]?only\b|\bwithout\s+(?:adding|buying|ordering)\b/i.test(
      prompt
    )
  ) {
    return false;
  }
  return true;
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

function joinTitles(titles: string[]) {
  if (titles.length <= 1) return titles[0] ?? "";
  return `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
}

/**
 * The assistant's answer. Plain text with line breaks: it reads well in the
 * chat bubble and never pretends to have checked out.
 */
export function buildSummary(options: {
  searchQuery: string;
  budget?: number;
  totalFound: number;
  ranked: RankedProduct[];
  cart: {
    requested: boolean;
    added: string[];
    alreadyInCart: string[];
    unavailable: Array<{
      title: string;
      reason: "buy-now-only" | "failed";
    }>;
    attempted: number;
  };
}): string {
  const { budget, totalFound, ranked, cart, searchQuery } = options;
  if (ranked.length === 0) {
    return `I opened Flipkart and searched for “${searchQuery}”, but no product cards loaded. Nothing was added to a cart. Try a shorter query or a different budget, and the next run will retry with a fresh browser.`;
  }

  const overview = budget
    ? `I compared ${totalFound} Flipkart listings for “${searchQuery}”, kept the options near ${formatInr(
        budget
      )}, and researched the ${ranked.length} strongest matches.`
    : `I compared ${totalFound} Flipkart listings for “${searchQuery}” and researched the ${ranked.length} strongest matches.`;

  const lines: string[] = [overview];

  ranked.slice(0, 4).forEach((product, index) => {
    const pricing = [
      formatInr(product.price),
      product.mrp && product.mrp > product.price
        ? `${Math.round(
            ((product.mrp - product.price) / product.mrp) * 100
          )}% off ${formatInr(product.mrp)}`
        : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const proof =
      product.rating !== undefined
        ? `${product.rating}★${
            product.reviewCount
              ? ` from ${formatReviews(product.reviewCount)} ratings`
              : ""
          }`
        : "";

    lines.push(
      "",
      `${index + 1}. ${product.title}`,
      `${pricing}${proof ? ` · ${proof}` : ""}`
    );
    if (product.rationale) lines.push(`Why: ${product.rationale}`);
    if (product.features?.length) {
      lines.push(`Features: ${product.features.slice(0, 5).join(" · ")}`);
    }
    if (product.specs?.length) {
      const specs = product.specs.filter((spec) => spec.length <= 100);
      if (specs.length > 0) {
        lines.push(`Specs: ${specs.slice(0, 5).join(" · ")}`);
      }
    }
  });

  const marked = ranked.filter((product) => product.recommended).slice(0, 2);
  const recommended = marked.length === 2 ? marked : ranked.slice(0, 2);

  if (recommended.length > 0) {
    lines.push("", recommended.length === 2 ? "My two picks:" : "My pick:");
    recommended.forEach((product, index) => {
      const label = index === 0 ? "Top pick" : "Runner-up";
      lines.push(
        `${label}: ${product.title} — ${
          product.rationale ?? "Strong fit for this request."
        }`
      );
    });
  }

  if (cart.requested) {
    const carted = [...cart.added, ...cart.alreadyInCart];
    const buyNowOnly = cart.unavailable
      .filter((item) => item.reason === "buy-now-only")
      .map((item) => item.title);
    const failed = cart.unavailable
      .filter((item) => item.reason === "failed")
      .map((item) => item.title);

    if (carted.length === 0) {
      if (buyNowOnly.length > 0) {
        lines.push(
          "",
          `Flipkart only offers “Buy now” for ${joinTitles(
            buyNowOnly
          )}, so ${
            buyNowOnly.length === 1 ? "it can't" : "they can't"
          } be added to a cart. Open the product ${
            buyNowOnly.length === 1 ? "link" : "links"
          } above to buy directly — I never place an order.`
        );
      } else {
        lines.push(
          "",
          "I couldn't add the picks to your cart automatically. Use the product links above to add one yourself — I never place an order."
        );
      }
    } else {
      const parts: string[] = [];
      if (cart.added.length > 0) {
        parts.push(`I added ${joinTitles(cart.added)} to your Flipkart cart`);
      }
      if (cart.alreadyInCart.length > 0) {
        parts.push(
          `${joinTitles(cart.alreadyInCart)} ${
            cart.alreadyInCart.length === 1 ? "was" : "were"
          } already in your cart`
        );
      }

      let sentence = parts.join(", and ");
      if (buyNowOnly.length > 0) {
        sentence += `. Flipkart only offers “Buy now” for ${joinTitles(
          buyNowOnly
        )}, so ${
          buyNowOnly.length === 1 ? "it wasn't" : "they weren't"
        } added to the cart — use the product link above.`;
      } else if (failed.length > 0) {
        sentence += `. ${joinTitles(
          failed
        )} didn't go through — use the product link above.`;
      } else {
        sentence +=
          ". Open your cart, keep the one you want, remove the rest, and place the order yourself — I never check out.";
      }
      lines.push("", sentence);
    }
  } else {
    lines.push(
      "",
      "I left your cart untouched on this run. Ask me to add the top two whenever you're ready."
    );
  }

  lines.push(
    "",
    "Prices and specs were read live from Flipkart just now. Availability and offers can change."
  );

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
