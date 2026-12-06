import { z } from "zod";
import type { createNvidiaGenerate } from "./llm";
import { formatInr, type RankedProduct } from "./flipkart";

/**
 * Turns four researched listings into a shopper-facing comparison.
 *
 * The model is deliberately constrained: it sees only the live prices, ratings
 * and page text we extracted, so it can phrase and compare them but cannot
 * invent a battery size or a warranty. If the call fails, the deterministic
 * ranking and summary still stand.
 */
type Llm = { generate: ReturnType<typeof createNvidiaGenerate> };

export type ShortlistResearch = {
  summary?: string;
  recommendation?: string;
  options: Map<string, { features: string[]; verdict?: string }>;
  topPickId: string;
  runnerUpId: string;
};

const payloadSchema = z.object({
  summary: z.string().max(800).optional(),
  recommendation: z.string().max(1000).optional(),
  topPickId: z.string().min(1),
  runnerUpId: z.string().min(1),
  options: z
    .array(
      z.object({
        externalId: z.string().min(1),
        features: z.array(z.string()).max(10),
        verdict: z.string().max(400).optional(),
      })
    )
    .max(8),
});

const responseSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    summary: { type: "string" },
    recommendation: { type: "string" },
    topPickId: { type: "string" },
    runnerUpId: { type: "string" },
    options: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          externalId: { type: "string" },
          features: {
            type: "array",
            items: { type: "string" },
            maxItems: 5,
          },
          verdict: { type: "string" },
        },
        required: ["externalId", "features", "verdict"],
      },
    },
  },
  required: [
    "summary",
    "recommendation",
    "topPickId",
    "runnerUpId",
    "options",
  ],
};

function cleanText(value: string | undefined, max: number) {
  const text = value?.replace(/\s+/g, " ").trim();
  return text ? text.slice(0, max) : undefined;
}

function cleanFeatures(features: string[]) {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const feature of features) {
    const text = cleanText(feature, 140);
    if (!text || text.length < 2) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(text);
    if (cleaned.length === 5) break;
  }
  return cleaned;
}

export async function researchShortlist(
  llm: Llm | null,
  prompt: string,
  products: RankedProduct[]
): Promise<ShortlistResearch | null> {
  if (!llm || products.length === 0) return null;

  const candidates = products
    .map((product, index) => {
      const pricing = [
        formatInr(product.price),
        product.mrp && product.mrp > product.price
          ? `MRP ${formatInr(product.mrp)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ");

      const proof =
        product.rating !== undefined
          ? `${product.rating}/5${
              product.reviewCount
                ? ` from ${product.reviewCount.toLocaleString("en-IN")} ratings`
                : ""
            }`
          : "not listed";

      return [
        `${index + 1}. ${product.title}`,
        `   ID: ${product.externalId}`,
        `   Price: ${pricing}`,
        `   Rating: ${proof}`,
        `   Heuristic note: ${product.rationale}`,
        `   Product-page highlights: ${
          product.highlights?.length
            ? product.highlights.slice(0, 8).join(" | ")
            : "not listed"
        }`,
        `   Product-page specifications: ${
          product.specs?.length
            ? product.specs.slice(0, 12).join(" | ")
            : "not listed"
        }`,
      ].join("\n");
    })
    .join("\n\n");

  const input = [
    `The shopper asked: "${prompt.slice(0, 600)}"`,
    "",
    "Candidates, with live data read from Flipkart moments ago:",
    "",
    candidates,
    "",
    "Choose the two products that best match the request. Prefer a strong balance of rating, review volume, price and relevant features. For every candidate write 3-5 very short feature bullets grounded in the supplied highlights/specs. Write a one-sentence verdict for each saying who it suits. The summary should introduce the shortlist in 1-2 sentences. The recommendation should explain why the two picks beat the other two in 1-2 sentences. Never invent a number, material, capability or warranty that is not present in the supplied data; if the page data is thin, say what is known instead. Use the IDs exactly as given.",
  ].join("\n");

  try {
    const result = await llm.generate({
      systemPrompt:
        "You are a meticulous shopping researcher. Compare only the facts supplied, never guess specifications, and return JSON that matches the requested schema.",
      messages: [{ role: "user", content: [{ type: "text", text: input }] }],
      temperature: 0.2,
      responseFormat: {
        type: "json_schema",
        name: "flipkart_shortlist_research",
        schema: responseSchema,
      },
    });

    const parsed = payloadSchema.safeParse(result.structuredContent);
    if (!parsed.success) {
      console.warn("[agent] research payload failed validation", parsed.error);
      return null;
    }

    const ids = products.map((product) => product.externalId);
    const valid = new Set(ids);
    const topPickId = valid.has(parsed.data.topPickId)
      ? parsed.data.topPickId
      : ids[0];
    const runnerUpId =
      valid.has(parsed.data.runnerUpId) && parsed.data.runnerUpId !== topPickId
        ? parsed.data.runnerUpId
        : (ids.find((id) => id !== topPickId) ?? topPickId);

    const options = new Map<
      string,
      { features: string[]; verdict?: string }
    >();
    for (const option of parsed.data.options) {
      if (!valid.has(option.externalId)) continue;
      options.set(option.externalId, {
        features: cleanFeatures(option.features),
        verdict: cleanText(option.verdict, 260),
      });
    }

    return {
      summary: cleanText(parsed.data.summary, 500),
      recommendation: cleanText(parsed.data.recommendation, 700),
      options,
      topPickId,
      runnerUpId,
    };
  } catch (error) {
    console.warn("[agent] shortlist research failed", error);
    return null;
  }
}
