import { ChatTurnMessage } from "@/lib/security/guard";
import { AgentStepTrace, OverpayApiError, OverpayOrderResult } from "@/lib/overpay/client";

export interface DirectProviderKeys {
  geminiKey?: string;
  openrouterKey?: string;
}

export function resolveGeminiApiKey(byok?: DirectProviderKeys): string | null {
  const fromUser = byok?.geminiKey?.trim();
  if (fromUser && fromUser.length > 10) return fromUser;
  const fromEnv = process.env.GEMINI_API_KEY?.trim();
  return fromEnv && fromEnv.length > 10 ? fromEnv : null;
}

export function resolveOpenRouterApiKey(byok?: DirectProviderKeys): string | null {
  const fromUser = byok?.openrouterKey?.trim();
  if (fromUser && fromUser.length > 10) return fromUser;
  const fromEnv = process.env.OPENROUTER_API_KEY?.trim();
  return fromEnv && fromEnv.length > 10 ? fromEnv : null;
}

export function isGeminiDirectConfigured(byok?: DirectProviderKeys): boolean {
  return resolveGeminiApiKey(byok) !== null;
}

export function isOpenRouterConfigured(byok?: DirectProviderKeys): boolean {
  return resolveOpenRouterApiKey(byok) !== null;
}

/**
 * Direct Google Gemini API (v1beta) — supports up to 65,536 output tokens in one shot!
 * Sends API key strictly in x-goog-api-key header (never in URL query params).
 */
export async function executeGeminiDirect(args: {
  modelId: string; // e.g. "gemini-2.5-flash" or "gemini-2.5-pro"
  systemPrompt: string;
  messages: ChatTurnMessage[];
  reasoningLevel: "low" | "medium" | "high";
  maxOutputTokens?: number;
  byok?: DirectProviderKeys;
  timeoutMs?: number;
}): Promise<OverpayOrderResult> {
  const apiKey = resolveGeminiApiKey(args.byok);
  if (!apiKey) {
    throw new OverpayApiError(
      "GEMINI_API_KEY is not set. Add it in .env.local or Settings → Models (BYOK) to use Direct Gemini 65K Turbo.",
      400,
      "missing_gemini_key"
    );
  }

  const cleanModel = args.modelId.replace(/^direct:/, "").trim() || "gemini-2.5-flash";
  const maxOutputTokens = Math.min(65536, Math.max(2048, args.maxOutputTokens ?? 32768));
  const thinkingBudget =
    args.reasoningLevel === "low" ? 0 : args.reasoningLevel === "high" ? 4096 : 1024;

  const contents = args.messages.map((m) => ({
    role: m.role === "assistant" ? "model" : "user",
    parts: [{ text: m.content }],
  }));

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens,
    temperature: args.reasoningLevel === "low" ? 0.3 : 0.6,
  };
  if (cleanModel.includes("2.5")) {
    generationConfig.thinkingConfig = { thinkingBudget };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(8_000, args.timeoutMs ?? 55_000));

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cleanModel)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: args.systemPrompt }] },
          contents,
          generationConfig,
        }),
        signal: controller.signal,
        cache: "no-store",
      }
    );

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { raw: text.slice(0, 300) };
    }

    if (!res.ok) {
      const errObj = parsed.error as Record<string, unknown> | undefined;
      const msg =
        (typeof errObj?.message === "string" && errObj.message) ||
        `Gemini API error (${res.status})`;
      throw new OverpayApiError(msg, res.status, "gemini_api_error");
    }

    const candidates = Array.isArray(parsed.candidates)
      ? (parsed.candidates as Array<Record<string, unknown>>)
      : [];
    const first = candidates[0];
    const content = first?.content as { parts?: Array<{ text?: string; thought?: boolean }> } | undefined;
    const outputText = (content?.parts || [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("")
      .trim();

    if (!outputText) {
      throw new OverpayApiError("Gemini returned an empty response.", 502, "empty_output");
    }

    const usageMeta = (parsed.usageMetadata as Record<string, unknown> | undefined) || {};
    const finishReason = String(first?.finishReason || "STOP").toLowerCase();
    const orderId = `gem_${Date.now().toString(36)}`;
    const step: AgentStepTrace = {
      step: 1,
      name: `Google Gemini Direct (${cleanModel} · 65K)`,
      listingId: "direct-gemini",
      orderId,
      costCents: 0,
      status: "completed",
    };

    return {
      orderId,
      fulfillmentStatus: "delivered",
      output: outputText,
      model: `google/${cleanModel} (Direct 65K)`,
      usage: {
        ...usageMeta,
        finish_reason: finishReason === "max_tokens" ? "length" : finishReason,
      },
      chargedCents: 0,
      releasedCents: 0,
      remainingBalanceCents: null,
      allowanceLeftCents: null,
      liveOverpay: true,
      agentSteps: [step],
    };
  } catch (err) {
    if (err instanceof OverpayApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new OverpayApiError("Google Gemini request timed out.", 504, "gemini_timeout");
    }
    throw new OverpayApiError(
      err instanceof Error ? err.message : "Network error calling Google Gemini.",
      502,
      "gemini_network_error"
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Direct OpenRouter Gateway — 1 API key gives access to 100+ models (including free high-limit coders).
 */
export async function executeOpenRouterDirect(args: {
  modelId: string; // e.g. "or:qwen/qwen3-coder:free" or "or:openrouter/free"
  systemPrompt: string;
  messages: ChatTurnMessage[];
  maxOutputTokens?: number;
  byok?: DirectProviderKeys;
  timeoutMs?: number;
}): Promise<OverpayOrderResult> {
  const apiKey = resolveOpenRouterApiKey(args.byok);
  if (!apiKey) {
    throw new OverpayApiError(
      "OPENROUTER_API_KEY is not set. Add it in .env.local or Settings → Models (BYOK) to use OpenRouter.",
      400,
      "missing_openrouter_key"
    );
  }

  const cleanModel = args.modelId.replace(/^or:/, "").trim() || "openrouter/free";
  const maxTokens = Math.min(32768, Math.max(2048, args.maxOutputTokens ?? 16384));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(8_000, args.timeoutMs ?? 55_000));

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://zpay-ai.vercel.app",
        "X-Title": "ZPayAI Private Workspace",
      },
      body: JSON.stringify({
        model: cleanModel,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: args.systemPrompt },
          ...args.messages,
        ],
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const text = await res.text();
    let parsed: Record<string, unknown> = {};
    try {
      parsed = text ? (JSON.parse(text) as Record<string, unknown>) : {};
    } catch {
      parsed = { raw: text.slice(0, 300) };
    }

    if (!res.ok) {
      const errObj = parsed.error as Record<string, unknown> | undefined;
      const msg =
        (typeof errObj?.message === "string" && errObj.message) ||
        `OpenRouter API error (${res.status})`;
      throw new OverpayApiError(msg, res.status, "openrouter_api_error");
    }

    const choices = Array.isArray(parsed.choices)
      ? (parsed.choices as Array<Record<string, unknown>>)
      : [];
    const first = choices[0];
    const message = first?.message as { content?: string } | undefined;
    const outputText = typeof message?.content === "string" ? message.content.trim() : "";

    if (!outputText) {
      throw new OverpayApiError("OpenRouter returned an empty response.", 502, "empty_output");
    }

    const resolvedModel = String(parsed.model || cleanModel);
    const usage = (parsed.usage as Record<string, unknown> | undefined) || {};
    const finishReason = String(first?.finish_reason || "stop").toLowerCase();
    const orderId = `or_${Date.now().toString(36)}`;

    return {
      orderId,
      fulfillmentStatus: "delivered",
      output: outputText,
      model: `${resolvedModel} (OpenRouter)`,
      usage: { ...usage, finish_reason: finishReason },
      chargedCents: 0,
      releasedCents: 0,
      remainingBalanceCents: null,
      allowanceLeftCents: null,
      liveOverpay: true,
      agentSteps: [
        {
          step: 1,
          name: `OpenRouter (${resolvedModel})`,
          listingId: "direct-openrouter",
          orderId,
          costCents: 0,
          status: "completed",
        },
      ],
    };
  } catch (err) {
    if (err instanceof OverpayApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new OverpayApiError("OpenRouter request timed out.", 504, "openrouter_timeout");
    }
    throw new OverpayApiError(
      err instanceof Error ? err.message : "Network error calling OpenRouter.",
      502,
      "openrouter_network_error"
    );
  } finally {
    clearTimeout(timer);
  }
}
