/**
 * NVIDIA NIM client for Stagehand's bring-your-own-LLM hook.
 *
 * Stagehand calls this function for `act`, `observe`, and `extract`. NVIDIA's
 * endpoint is OpenAI-compatible, so we speak that shape directly and avoid
 * pulling another SDK into the Convex bundle.
 */

const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";
// `meta/llama-3.3-70b-instruct` was retired by NVIDIA in August 2026.
// Nemotron 3.5 Lightning is fast and supports JSON mode.
const DEFAULT_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
const REQUEST_TIMEOUT_MS = 60_000;

type TextBlock = { type: "text"; text: string };
type ImageBlock = { type: "image"; data: string; mimeType: string };
type ToolUseBlock = {
  type: "tool_use";
  id: string;
  name: string;
  input: Record<string, unknown>;
};
type ToolResultBlock = {
  type: "tool_result";
  toolUseId: string;
  content: ContentBlock[];
  isError?: boolean;
};
type ContentBlock = TextBlock | ImageBlock | ToolUseBlock | ToolResultBlock;

/** Matches the JSON value shape Stagehand's structured result expects. */
type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type GenerateParams = {
  messages: Array<{
    role: "user" | "assistant";
    content: ContentBlock | ContentBlock[];
  }>;
  systemPrompt?: string;
  temperature?: number;
  responseFormat?:
    | { type: "text" }
    | { type: "json_schema"; name: string; schema: unknown };
};

type OpenAITextPart = { type: "text"; text: string };
type OpenAIImagePart = {
  type: "image_url";
  image_url: { url: string };
};
type OpenAIPart = OpenAITextPart | OpenAIImagePart;

function toOpenAIContent(
  content: ContentBlock | ContentBlock[]
): string | OpenAIPart[] {
  const blocks = Array.isArray(content) ? content : [content];
  const parts = blocks.map((block): OpenAIPart => {
    switch (block.type) {
      case "text":
        return { type: "text", text: block.text };
      case "image":
        return {
          type: "image_url",
          image_url: {
            url: `data:${block.mimeType};base64,${block.data}`,
          },
        };
      case "tool_use":
        return {
          type: "text",
          text: `Tool call ${block.name}: ${JSON.stringify(block.input)}`,
        };
      case "tool_result":
        return {
          type: "text",
          text: `Tool result: ${JSON.stringify(block.content)}`,
        };
      default:
        return { type: "text", text: JSON.stringify(block) };
    }
  });

  // Plain text is the common path. Collapsing it to a string keeps older
  // NVIDIA-hosted models happy; only send the multimodal array when an image
  // is actually present.
  if (parts.every((part) => part.type === "text")) {
    return parts.map((part) => (part as OpenAITextPart).text).join("\n");
  }
  return parts;
}

function parseJson(text: string): JsonValue {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed) as JsonValue;
  } catch {
    // Models occasionally wrap JSON in a markdown fence.
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) {
      return JSON.parse(fenced[1].trim()) as JsonValue;
    }
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(trimmed.slice(start, end + 1)) as JsonValue;
    }
    throw new Error("NVIDIA returned output that was not valid JSON.");
  }
}

type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema | JsonSchema[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
  enum?: JsonValue[];
  $ref?: string;
  $defs?: Record<string, JsonSchema>;
  definitions?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
};

/** The model produced JSON, but it does not satisfy the schema it was given. */
class StructuredOutputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StructuredOutputError";
  }
}

function asSchema(value: unknown): JsonSchema | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as JsonSchema;
}

function resolveRef(
  schema: JsonSchema,
  root: JsonSchema,
  seen = new Set<JsonSchema>()
): JsonSchema {
  if (!schema.$ref || seen.has(schema)) return schema;
  const defs = root.$defs ?? root.definitions;
  const match = /^#\/(?:\$defs|definitions)\/(.+)$/.exec(schema.$ref);
  if (!match || !defs) return schema;
  const target = asSchema(defs[match[1]]);
  if (!target) return schema;
  seen.add(schema);
  return resolveRef(target, root, seen);
}

function schemaTypes(schema: JsonSchema) {
  return Array.isArray(schema.type)
    ? schema.type
    : schema.type
      ? [schema.type]
      : [];
}

function matchesType(value: JsonValue, schema: JsonSchema) {
  const types = schemaTypes(schema);
  if (types.length === 0) return true;
  return types.some((type) => {
    switch (type) {
      case "null":
        return value === null;
      case "object":
        return typeof value === "object" && value !== null && !Array.isArray(value);
      case "array":
        return Array.isArray(value);
      case "string":
        return typeof value === "string";
      case "number":
        return typeof value === "number" && Number.isFinite(value);
      case "integer":
        return typeof value === "number" && Number.isInteger(value);
      case "boolean":
        return typeof value === "boolean";
      default:
        return true;
    }
  });
}

function describeValue(value: JsonValue) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value;
}

/**
 * Stagehand validates the model's JSON with strict Zod schemas. NVIDIA models
 * occasionally add an extra key (for example `twoStep` inside `action`), return
 * numbers as strings, or flatten a nested object. Prune the value to the shape
 * Stagehand asked for, fix the common slips, and let the caller retry once if a
 * required key is genuinely missing.
 */
function sanitizeValue(
  value: JsonValue,
  inputSchema: JsonSchema,
  root: JsonSchema,
  path = "$"
): JsonValue | undefined {
  const schema = resolveRef(inputSchema, root);

  if (schema.allOf?.length) {
    // Merge the branches instead of applying them one after another, otherwise
    // the first pass would prune keys that a later branch requires.
    const { allOf, ...base } = schema;
    const merged: JsonSchema = { ...base };
    for (const part of allOf) {
      const resolved = resolveRef(part, root);
      merged.properties = {
        ...merged.properties,
        ...resolved.properties,
      };
      merged.required = Array.from(
        new Set([...(merged.required ?? []), ...(resolved.required ?? [])])
      );
      if (resolved.type) merged.type = resolved.type;
      if (resolved.additionalProperties !== undefined) {
        merged.additionalProperties = resolved.additionalProperties;
      }
    }
    return sanitizeValue(value, merged, root, path);
  }

  const union = schema.anyOf ?? schema.oneOf;
  if (union?.length) {
    const branch =
      union.find((candidate) => matchesType(value, resolveRef(candidate, root))) ??
      union[0];
    return sanitizeValue(value, branch, root, path);
  }

  const types = schemaTypes(schema);

  // Models sometimes return numbers or booleans as strings. Coerce only when
  // the schema asks for that primitive, so arbitrary text is never rewritten.
  let candidate = value;
  if (
    types.includes("boolean") &&
    typeof candidate === "string" &&
    /^(true|false)$/i.test(candidate.trim())
  ) {
    candidate = /^true$/i.test(candidate.trim());
  }
  if (
    (types.includes("number") || types.includes("integer")) &&
    typeof candidate === "string"
  ) {
    const numeric = Number(candidate.replace(/[₹,\s]/g, ""));
    if (Number.isFinite(numeric)) candidate = numeric;
  }
  if (types.includes("string") && typeof candidate === "number") {
    candidate = String(candidate);
  }

  if (types.length > 0 && !matchesType(candidate, schema)) {
    throw new StructuredOutputError(
      `Expected ${types.join(" or ")} at ${path}, received ${describeValue(candidate)}.`
    );
  }

  if (
    schema.enum?.length &&
    !schema.enum.some(
      (item) => JSON.stringify(item) === JSON.stringify(candidate)
    )
  ) {
    throw new StructuredOutputError(
      `Expected one of ${schema.enum.map((item) => JSON.stringify(item)).join(", ")} at ${path}.`
    );
  }

  if (Array.isArray(candidate)) {
    const itemSchema = Array.isArray(schema.items)
      ? schema.items[0]
      : schema.items;
    if (!itemSchema) return candidate;
    return candidate.map((item, index) => {
      const sanitized = sanitizeValue(
        item,
        itemSchema,
        root,
        `${path}[${index}]`
      );
      return sanitized === undefined ? item : sanitized;
    });
  }

  if (candidate !== null && typeof candidate === "object") {
    let working = candidate as Record<string, JsonValue>;

    // Some models flatten the action fields into the root object.
    if (
      schema.properties?.action &&
      working.action === undefined &&
      typeof working.elementId === "string" &&
      typeof working.method === "string"
    ) {
      working = {
        ...working,
        action: {
          elementId: working.elementId,
          description:
            typeof working.description === "string" ? working.description : "",
          method: working.method,
          arguments: Array.isArray(working.arguments)
            ? working.arguments
            : [],
        },
      };
    }

    // `twoStep` belongs next to `action`, not inside it.
    const action =
      working.action &&
      typeof working.action === "object" &&
      !Array.isArray(working.action)
        ? (working.action as Record<string, JsonValue>)
        : null;
    if (schema.properties?.twoStep && working.twoStep === undefined) {
      if (action && typeof action.twoStep === "boolean") {
        working = { ...working, twoStep: action.twoStep };
      }
    }
    if (!schema.properties?.twoStep && action && action.twoStep !== undefined) {
      const cleaned = { ...action };
      delete cleaned.twoStep;
      working = { ...working, action: cleaned };
    }

    if (!schema.properties) return working;

    const result: Record<string, JsonValue> = {};
    for (const [key, propertySchema] of Object.entries(schema.properties)) {
      const raw = working[key];
      if (raw === undefined) {
        // The act schema requires these two; their absence is almost always an
        // omission rather than a meaningful choice.
        if (key === "twoStep" && schema.required?.includes(key)) {
          result[key] = false;
        } else if (key === "arguments" && schema.required?.includes(key)) {
          result[key] = [];
        }
        continue;
      }
      const sanitized = sanitizeValue(
        raw,
        propertySchema,
        root,
        `${path}.${key}`
      );
      if (sanitized !== undefined) result[key] = sanitized;
    }

    if (schema.additionalProperties === true) {
      for (const [key, raw] of Object.entries(working)) {
        if (!(key in result) && !(key in schema.properties)) result[key] = raw;
      }
    }

    const missing = (schema.required ?? []).filter(
      (key) =>
        result[key] === undefined && key !== "twoStep" && key !== "arguments"
    );
    if (missing.length > 0) {
      throw new StructuredOutputError(
        `Missing required ${missing.length === 1 ? "key" : "keys"} at ${path}: ${missing.join(", ")}.`
      );
    }

    return result;
  }

  return candidate;
}

/**
 * Stagehand only issues structured generations today, but the callback is
 * typed for both shapes so a future text call does not crash.
 */
export function createNvidiaGenerate(options: {
  apiKey: string;
  model?: string;
}) {
  const model = options.model?.trim() || DEFAULT_MODEL;

  return async function generate(params: GenerateParams) {
    const responseFormat = params.responseFormat;
    const wantsJson = responseFormat?.type === "json_schema";
    const schema =
      wantsJson && responseFormat ? asSchema(responseFormat.schema) : null;

    const schemaInstruction =
      wantsJson && responseFormat
        ? `\n\nReturn only a single JSON object that satisfies this JSON Schema. Do not wrap it in markdown and do not add commentary.\n${JSON.stringify(
            responseFormat.schema
          )}`
        : "\n\nAnswer with plain text only.";

    const buildBody = (repair?: string): Record<string, unknown> => {
      const messages: Array<{
        role: "system" | "user" | "assistant";
        content: string | OpenAIPart[];
      }> = [
        {
          role: "system",
          content: `${params.systemPrompt ?? "You are a precise browser automation assistant."}${schemaInstruction}`,
        },
        ...params.messages.map((message) => ({
          role: message.role,
          content: toOpenAIContent(message.content),
        })),
      ];
      if (repair) {
        messages.push({ role: "user", content: repair });
      }

      const body: Record<string, unknown> = {
        model,
        messages,
        temperature: params.temperature ?? 0.2,
        max_tokens: 4096,
        stream: false,
      };
      if (model.includes("nemotron")) {
        // Nemotron 3.5 is a reasoning model. Left on, it can spend the entire
        // completion budget on hidden reasoning and return empty content. These
        // calls are structured extraction, so skipping the reasoning pass is both
        // faster and more reliable.
        body.chat_template_kwargs = { enable_thinking: false };
      }
      if (wantsJson) {
        // NVIDIA's OpenAI-compatible models vary in JSON-schema support. A plain
        // JSON mode plus the schema in the system prompt works across them; the
        // callback parses and Stagehand validates the result.
        body.response_format = { type: "json_object" };
      }
      return body;
    };

    const send = async (body: Record<string, unknown>) => {
      const attemptController = new AbortController();
      const attemptTimeout = setTimeout(
        () => attemptController.abort(),
        REQUEST_TIMEOUT_MS
      );
      try {
        return await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${options.apiKey}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(body),
          signal: attemptController.signal,
        });
      } finally {
        clearTimeout(attemptTimeout);
      }
    };

    const request = async (repair?: string) => {
      const body = buildBody(repair);
      let response = await send(body);

      // Not every NVIDIA-hosted model accepts `response_format`. If the
      // rejection is about that field, retry once with the schema only in the
      // system prompt.
      if (
        !response.ok &&
        wantsJson &&
        (response.status === 400 || response.status === 422)
      ) {
        const detail = await response.text().catch(() => "");
        if (/response_format|json_object|unsupported|schema/i.test(detail)) {
          delete body.response_format;
          response = await send(body);
        } else {
          throw new Error(
            `NVIDIA ${response.status}: ${detail.slice(0, 400) || response.statusText}`
          );
        }
      }

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          `NVIDIA ${response.status}: ${detail.slice(0, 400) || response.statusText}`
        );
      }

      const payload = (await response.json()) as {
        choices?: Array<{
          finish_reason?: string;
          message?: {
            content?: string | Array<{ text?: string }> | null;
          };
        }>;
        usage?: {
          prompt_tokens?: number;
          completion_tokens?: number;
          total_tokens?: number;
        };
      };

      const rawContent = payload.choices?.[0]?.message?.content;
      const text =
        typeof rawContent === "string"
          ? rawContent.trim()
          : Array.isArray(rawContent)
            ? rawContent
                .map((part) => part.text ?? "")
                .join("")
                .trim()
            : "";
      if (!text) {
        throw new Error(
          `NVIDIA returned an empty completion (finish: ${
            payload.choices?.[0]?.finish_reason ?? "unknown"
          }).`
        );
      }

      const usage = payload.usage
        ? {
            inputTokens: payload.usage.prompt_tokens ?? 0,
            outputTokens: payload.usage.completion_tokens ?? 0,
            totalTokens: payload.usage.total_tokens ?? 0,
          }
        : undefined;

      return {
        text,
        usage,
        finishReason: payload.choices?.[0]?.finish_reason,
      };
    };

    if (!wantsJson) {
      // Stagehand only issues structured generations today. Failing loudly is
      // better than returning a shape its validator cannot accept.
      throw new Error("Stagehand requested a text generation; expected JSON.");
    }

    const parseStructured = (text: string): JsonValue => {
      let parsed: JsonValue;
      try {
        parsed = parseJson(text);
      } catch {
        throw new StructuredOutputError("The response was not valid JSON.");
      }
      if (!schema) return parsed;
      const sanitized = sanitizeValue(parsed, schema, schema);
      if (sanitized === undefined) {
        throw new StructuredOutputError("The response did not match the schema.");
      }
      return sanitized;
    };

    let completion = await request();
    let structuredContent: JsonValue;
    try {
      structuredContent = parseStructured(completion.text);
    } catch (error) {
      if (!(error instanceof StructuredOutputError)) throw error;
      console.warn(
        "[nvidia] structured output rejected, retrying",
        completion.finishReason,
        error.message
      );
      completion = await request(
        `Your previous response was rejected: ${error.message} Return the corrected JSON object only. It must match the JSON Schema above exactly and must not include any extra keys.`
      );
      structuredContent = parseStructured(completion.text);
    }

    return {
      role: "assistant" as const,
      content: {
        type: "text" as const,
        text: JSON.stringify(structuredContent),
      },
      outputFormat: "json_schema" as const,
      structuredContent,
      ...(completion.usage ? { usage: completion.usage } : {}),
    };
  };
}
