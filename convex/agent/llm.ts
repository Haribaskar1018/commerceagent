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

    const schemaInstruction =
      wantsJson && responseFormat
        ? `\n\nReturn only a single JSON object that satisfies this JSON Schema. Do not wrap it in markdown and do not add commentary.\n${JSON.stringify(
            responseFormat.schema
          )}`
        : "\n\nAnswer with plain text only.";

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

    const send = async () => {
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

    let response = await send();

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
        response = await send();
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

    if (!wantsJson) {
      // Stagehand only issues structured generations today. Failing loudly is
      // better than returning a shape its validator cannot accept.
      throw new Error("Stagehand requested a text generation; expected JSON.");
    }

    let structuredContent: JsonValue;
    try {
      structuredContent = parseJson(text);
    } catch (error) {
      console.warn(
        "[nvidia] unparseable JSON",
        payload.choices?.[0]?.finish_reason,
        text.slice(0, 500)
      );
      throw error;
    }

    return {
      role: "assistant" as const,
      content: { type: "text" as const, text },
      outputFormat: "json_schema" as const,
      structuredContent,
      ...(usage ? { usage } : {}),
    };
  };
}
