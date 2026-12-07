import { z } from "zod";
import { sanitizePromptInput, stripPiiFromText } from "./sanitize";

export interface AiProviderStatus {
  configured: boolean;
  provider: "GEMINI_API" | "OPENAI_API" | "SYNTHETIC_FIXTURE" | "NONE";
  externalLlmEnabled: boolean;
}

export class AiProviderError extends Error {
  constructor(
    public readonly code:
      | "PROVIDER_UNCONFIGURED"
      | "RATE_LIMITED"
      | "TIMEOUT"
      | "MALFORMED_RESPONSE"
      | "UPSTREAM_ERROR",
    public readonly statusCode: number,
    message: string
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

export function getAiProviderStatus(externalFlagActive = true): AiProviderStatus {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  if (externalFlagActive && geminiKey) {
    return { configured: true, provider: "GEMINI_API", externalLlmEnabled: true };
  }
  if (externalFlagActive && openaiKey) {
    return { configured: true, provider: "OPENAI_API", externalLlmEnabled: true };
  }
  if (process.env.NODE_ENV !== "production") {
    return { configured: false, provider: "SYNTHETIC_FIXTURE", externalLlmEnabled: false };
  }
  return { configured: false, provider: "NONE", externalLlmEnabled: false };
}

function extractFirstJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  return JSON.parse(candidate);
}

/**
 * Isolated server-side AI provider interface.
 * Strips PII before calling external providers, validates response shape with Zod,
 * never logs raw documents/PII/keys, and uses synthetic fixtures only outside production.
 */
export async function executeStructuredAiCall<T>(options: {
  systemInstruction: string;
  userPayload: string;
  schema: z.ZodType<T>;
  externalFlagActive?: boolean;
  timeoutMs?: number;
  syntheticFallback: () => T;
  fetchImpl?: typeof fetch;
}): Promise<{ data: T; provider: AiProviderStatus["provider"]; usedSyntheticFixture: boolean }> {
  const status = getAiProviderStatus(options.externalFlagActive ?? true);
  const sanitizedPrompt = stripPiiFromText(sanitizePromptInput(options.userPayload, 6000));
  const fetchFn = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 12000;

  if (!status.configured) {
    if (process.env.NODE_ENV !== "production") {
      return {
        data: options.schema.parse(options.syntheticFallback()),
        provider: "SYNTHETIC_FIXTURE",
        usedSyntheticFixture: true,
      };
    }
    throw new AiProviderError(
      "PROVIDER_UNCONFIGURED",
      503,
      "Live AI provider credentials are not configured. Local deterministic tools and PDF export remain available."
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    let rawText = "";

    if (status.provider === "GEMINI_API") {
      const apiKey = process.env.GEMINI_API_KEY!.trim();
      const res = await fetchFn(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: options.systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: sanitizedPrompt }] }],
            generationConfig: {
              temperature: 0.25,
              maxOutputTokens: 900,
              responseMimeType: "application/json",
            },
          }),
        }
      );

      if (res.status === 429) {
        throw new AiProviderError("RATE_LIMITED", 429, "AI provider rate limit reached. Please retry in a moment.");
      }
      if (!res.ok) {
        throw new AiProviderError("UPSTREAM_ERROR", 502, "AI provider returned an error. Please try again.");
      }
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    } else if (status.provider === "OPENAI_API") {
      const apiKey = process.env.OPENAI_API_KEY!.trim();
      const res = await fetchFn("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: "gpt-4o-mini",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: options.systemInstruction },
            { role: "user", content: sanitizedPrompt },
          ],
          temperature: 0.25,
          max_tokens: 900,
        }),
      });

      if (res.status === 429) {
        throw new AiProviderError("RATE_LIMITED", 429, "AI provider rate limit reached. Please retry in a moment.");
      }
      if (!res.ok) {
        throw new AiProviderError("UPSTREAM_ERROR", 502, "AI provider returned an error. Please try again.");
      }
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      rawText = json?.choices?.[0]?.message?.content || "";
    }

    if (!rawText.trim()) {
      throw new AiProviderError("MALFORMED_RESPONSE", 502, "AI provider returned an empty response.");
    }

    let parsedJson: unknown;
    try {
      parsedJson = extractFirstJsonObject(rawText);
    } catch {
      throw new AiProviderError("MALFORMED_RESPONSE", 502, "AI provider returned invalid JSON.");
    }

    const validated = options.schema.safeParse(parsedJson);
    if (!validated.success) {
      throw new AiProviderError("MALFORMED_RESPONSE", 502, "AI provider response did not match the expected structure.");
    }

    return {
      data: validated.data,
      provider: status.provider,
      usedSyntheticFixture: false,
    };
  } catch (err) {
    if (err instanceof AiProviderError) {
      throw err;
    }
    if (err instanceof Error && err.name === "AbortError") {
      throw new AiProviderError("TIMEOUT", 504, "AI provider request timed out. Please retry.");
    }
    throw new AiProviderError("UPSTREAM_ERROR", 502, "Could not reach AI provider. Please retry.");
  } finally {
    clearTimeout(timer);
  }
}
