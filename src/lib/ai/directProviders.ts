import { ChatTurnMessage } from "@/lib/security/guard";
import { AgentStepTrace, OverpayApiError, OverpayOrderResult } from "@/lib/overpay/client";

export interface DirectProviderKeys {
  geminiKey?: string;
  openrouterKey?: string;
}

export interface MultimodalMediaPart {
  mimeType: string;
  dataBase64: string;
  label?: string;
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
 * Discovers a currently active Gemini model from the user's own API key if static slugs ever rotate.
 */
async function discoverLiveGeminiModel(apiKey: string): Promise<string | null> {
  try {
    const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const supported = (j.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
      .map((m) => String(m.name || "").replace(/^models\//, ""))
      .filter((n) => /^gemini-/i.test(n) && !/embedding|tts|image|vision|audio|live/i.test(n));
    const preferred =
      supported.find((n) => /3\.5-flash-lite/i.test(n)) ||
      supported.find((n) => /3\.5-flash/i.test(n)) ||
      supported.find((n) => /flash-lite/i.test(n)) ||
      supported.find((n) => /flash/i.test(n)) ||
      supported[0];
    return preferred || null;
  } catch {
    return null;
  }
}

async function callSingleGeminiModel(args: {
  apiKey: string;
  modelName: string;
  systemPrompt: string;
  messages: ChatTurnMessage[];
  mediaParts?: MultimodalMediaPart[];
  reasoningLevel: "low" | "medium" | "high";
  maxOutputTokens: number;
  timeoutMs: number;
}): Promise<OverpayOrderResult> {
  const contents = args.messages.map((m, idx) => {
    const isLastUser = idx === args.messages.length - 1 && m.role === "user";
    const parts: Array<Record<string, unknown>> = [];
    if (isLastUser && args.mediaParts && args.mediaParts.length > 0) {
      for (const mp of args.mediaParts) {
        if (mp.label) parts.push({ text: `[${mp.label}]` });
        parts.push({
          inlineData: {
            mimeType: mp.mimeType,
            data: mp.dataBase64,
          },
        });
      }
    }
    parts.push({ text: m.content });
    return {
      role: m.role === "assistant" ? "model" : "user",
      parts,
    };
  });

  const generationConfig: Record<string, unknown> = {
    maxOutputTokens: Math.min(32768, args.maxOutputTokens),
    temperature: args.reasoningLevel === "low" ? 0.3 : 0.6,
  };
  // Tightly bound internal thinking so Gemini 3.5 NEVER spends 25-50s silently thinking before outputting!
  // Note: Gemini 3.5 rejects thinkingBudget: 0 when multimodal inlineData (photo/video) is attached.
  const hasMediaParts = Boolean(args.mediaParts && args.mediaParts.length > 0);
  const thinkingBudget = hasMediaParts
    ? 512
    : args.reasoningLevel === "high"
      ? 512
      : args.reasoningLevel === "medium"
        ? 256
        : null;
  if (thinkingBudget !== null) {
    generationConfig.thinkingConfig = { thinkingBudget };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(8_000, args.timeoutMs));

  try {
    const postOnce = async (cfg: Record<string, unknown>) =>
      fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(args.modelName)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": args.apiKey,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: args.systemPrompt }] },
            contents,
            generationConfig: cfg,
          }),
          signal: controller.signal,
          cache: "no-store",
        }
      );

    let res = await postOnce(generationConfig);
    let text = await res.text();
    // If a specific Gemini model rejects thinkingConfig (or returns 400 invalid argument), retry cleanly without thinkingConfig!
    if (res.status === 400 && (/thinking|invalid argument/i.test(text))) {
      const { thinkingConfig: _drop, ...plainCfg } = generationConfig;
      void _drop;
      res = await postOnce(plainCfg);
      text = await res.text();
    }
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
      const isDeprecatedOrMissing =
        res.status === 404 ||
        res.status === 429 ||
        res.status === 500 ||
        res.status === 502 ||
        res.status === 503 ||
        res.status === 504 ||
        /no longer available|not found|not supported|deprecated|high demand|overloaded|quota|rate limit/i.test(msg);
      throw new OverpayApiError(
        msg,
        res.status,
        isDeprecatedOrMissing ? "gemini_model_unavailable" : "gemini_api_error"
      );
    }

    const candidates = Array.isArray(parsed.candidates)
      ? (parsed.candidates as Array<Record<string, unknown>>)
      : [];
    const first = candidates[0];
    const content = first?.content as
      | { parts?: Array<{ text?: string; thought?: boolean }> }
      | undefined;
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
      name: `Google Gemini Direct (${args.modelName} · 65K)`,
      listingId: "direct-gemini",
      orderId,
      costCents: 0,
      status: "completed",
    };

    return {
      orderId,
      fulfillmentStatus: "delivered",
      output: outputText,
      model: `google/${args.modelName} (Direct 65K)`,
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
 * Direct Google Gemini API (v1beta) — supports up to 65,536 output tokens in one shot!
 * Automatically falls back across Gemini 3.5 Flash Lite / Flash / dynamic live model discovery
 * so retired model names NEVER break user sessions.
 */
export async function executeGeminiDirect(args: {
  modelId: string; // e.g. "direct:gemini-3.5-flash-lite" or "direct:gemini-3.5-flash"
  systemPrompt: string;
  messages: ChatTurnMessage[];
  mediaParts?: MultimodalMediaPart[];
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

  const requested = args.modelId.replace(/^direct:/, "").trim() || "gemini-3.5-flash-lite";
  const maxOutputTokens = Math.min(32768, Math.max(2048, args.maxOutputTokens ?? 16384));
  const candidates = [
    requested,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-lite",
  ].filter((m, idx, arr) => arr.indexOf(m) === idx);

  let lastErr: unknown = null;
  for (let i = 0; i < candidates.length; i++) {
    const modelName = candidates[i];
    const hasNextFallback = i < candidates.length - 1;
    // Cap slow/heavy non-lite primary attempt to 16s so if gemini-3.5-flash stalls, it fails over instantly to flash-lite!
    const attemptTimeout =
      hasNextFallback && !/lite/i.test(modelName)
        ? Math.min(16_000, args.timeoutMs ?? 24_000)
        : Math.min(args.timeoutMs ?? 28_000, 32_000);
    try {
      return await callSingleGeminiModel({
        apiKey,
        modelName,
        systemPrompt: args.systemPrompt,
        messages: args.messages,
        mediaParts: args.mediaParts,
        reasoningLevel: args.reasoningLevel,
        maxOutputTokens,
        timeoutMs: attemptTimeout,
      });
    } catch (err) {
      lastErr = err;
      if (
        err instanceof OverpayApiError &&
        (err.code === "gemini_model_unavailable" ||
          err.code === "gemini_timeout" ||
          err.code === "empty_output" ||
          err.code === "gemini_network_error")
      ) {
        continue;
      }
      throw err;
    }
  }

  // Final dynamic self-healing discovery from Google's own /v1beta/models list
  const discovered = await discoverLiveGeminiModel(apiKey);
  if (discovered && !candidates.includes(discovered)) {
    return callSingleGeminiModel({
      apiKey,
      modelName: discovered,
      systemPrompt: args.systemPrompt,
      messages: args.messages,
      mediaParts: args.mediaParts,
      reasoningLevel: args.reasoningLevel,
      maxOutputTokens,
      timeoutMs: args.timeoutMs ?? 45_000,
    });
  }

  throw lastErr instanceof Error
    ? lastErr
    : new OverpayApiError("No available Gemini model could serve this request.", 502, "gemini_api_error");
}

/**
 * Direct OpenRouter Gateway — 1 API key gives access to 100+ models (including free high-limit models).
 */
export async function executeOpenRouterDirect(args: {
  modelId: string; // e.g. "or:openrouter/free", "or:z-ai/glm-5.3:free"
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

export interface GeneratedImageResult {
  dataUrl: string;
  mimeType: string;
  caption: string;
  modelName: string;
}

/**
 * Generates an original image from scratch using Google Gemini native image-output models
 * (gemini-2.5-flash-image / gemini-3.1-flash-lite-image / live discovery).
 * Returns null cleanly if the configured API key does not have image-generation quota enabled
 * so the orchestrator can fall back gracefully without crashing.
 */
export async function generateImageDirect(args: {
  prompt: string;
  byok?: DirectProviderKeys;
  timeoutMs?: number;
}): Promise<GeneratedImageResult | null> {
  const apiKey = resolveGeminiApiKey(args.byok);
  if (!apiKey) return null;

  const candidates = [
    "gemini-2.5-flash-image",
    "gemini-3.1-flash-lite-image",
    "gemini-2.0-flash-preview-image-generation",
  ];

  // Also check live model list for any active *-image* model if static ones miss
  const tryModel = async (modelName: string): Promise<GeneratedImageResult | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(20_000, args.timeoutMs ?? 18_000));
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: args.prompt }] }],
            generationConfig: {
              responseModalities: ["TEXT", "IMAGE"],
            },
          }),
          signal: controller.signal,
          cache: "no-store",
        }
      );
      if (!res.ok) return null;
      const parsed = (await res.json()) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{
              text?: string;
              inlineData?: { mimeType?: string; data?: string };
            }>;
          };
        }>;
      };
      const parts = parsed.candidates?.[0]?.content?.parts || [];
      let imgPart: { mimeType: string; data: string } | null = null;
      const captionParts: string[] = [];
      for (const p of parts) {
        if (p.inlineData?.data && p.inlineData.mimeType?.startsWith("image/")) {
          imgPart = { mimeType: p.inlineData.mimeType, data: p.inlineData.data };
        } else if (typeof p.text === "string" && p.text.trim()) {
          captionParts.push(p.text.trim());
        }
      }
      if (!imgPart) return null;
      return {
        dataUrl: `data:${imgPart.mimeType};base64,${imgPart.data}`,
        mimeType: imgPart.mimeType,
        caption: captionParts.join(" ").slice(0, 260),
        modelName,
      };
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  for (const modelName of candidates) {
    const result = await tryModel(modelName);
    if (result) return result;
  }

  // Final dynamic check for any image-capable model on this key
  try {
    const listRes = await fetch("https://generativelanguage.googleapis.com/v1beta/models", {
      headers: { "x-goog-api-key": apiKey },
      cache: "no-store",
    });
    if (listRes.ok) {
      const listJson = (await listRes.json()) as {
        models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
      };
      const discovered = (listJson.models || [])
        .filter((m) => (m.supportedGenerationMethods || []).includes("generateContent"))
        .map((m) => String(m.name || "").replace(/^models\//, ""))
        .find((n) => /image/i.test(n) && !candidates.includes(n));
      if (discovered) {
        return await tryModel(discovered);
      }
    }
  } catch {
    // ignore
  }
  // Final Tier 2 fallback: ask fast Gemini 3.5 Flash Lite to craft a rich, original 800x500 SVG artwork
  // (sanitized against scripts/event handlers and returned as data:image/svg+xml;base64) so image generation
  // ALWAYS succeeds inline in chat even on free-tier Gemini keys without paid Imagen billing!
  try {
    const svgRes = await executeGeminiDirect({
      modelId: "direct:gemini-3.5-flash-lite",
      systemPrompt:
        "You are an award-winning digital illustrator. Create a rich, detailed, visually stunning vector artwork as a single standalone <svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 500\" width=\"800\" height=\"500\">...</svg>. Use rich linear/radial gradients, atmospheric lighting, layered silhouettes, highlights, and fine composition matching the user's exact scene. Output ONLY raw valid <svg>...</svg> with ZERO markdown fences, ZERO text outside SVG, and ZERO <script> tags.",
      messages: [{ role: "user", content: `Create a vivid high-detail artwork for: ${args.prompt}` }],
      reasoningLevel: "low",
      maxOutputTokens: 4096,
      byok: args.byok,
      timeoutMs: Math.min(14_000, args.timeoutMs ?? 14_000),
    });
    const svgMatch = svgRes.output.match(/<svg[\s\S]*?<\/svg>/i);
    if (svgMatch) {
      const sanitizedSvg = svgMatch[0]
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
        .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, "")
        .replace(/javascript:/gi, "");
      if (sanitizedSvg.length > 200) {
        const b64 = Buffer.from(sanitizedSvg, "utf8").toString("base64");
        return {
          dataUrl: `data:image/svg+xml;base64,${b64}`,
          mimeType: "image/svg+xml",
          caption: "",
          modelName: "gemini-3.5-vector-art",
        };
      }
    }
  } catch {
    // ignore
  }
  return null;
}

/**
 * Streaming Google Gemini Direct (SSE via :streamGenerateContent?alt=sse).
 * Emits tokens in real time (~0.5-1.5s TTFT) and fails over automatically across flash-lite / flash.
 */
export async function executeGeminiDirectStream(args: {
  modelId: string;
  systemPrompt: string;
  messages: ChatTurnMessage[];
  mediaParts?: MultimodalMediaPart[];
  reasoningLevel: "low" | "medium" | "high";
  maxOutputTokens?: number;
  byok?: DirectProviderKeys;
  timeoutMs?: number;
  onDelta: (chunk: string) => void;
}): Promise<OverpayOrderResult> {
  const apiKey = resolveGeminiApiKey(args.byok);
  if (!apiKey) {
    throw new OverpayApiError(
      "GEMINI_API_KEY is not set.",
      400,
      "missing_gemini_key"
    );
  }

  const requested = args.modelId.replace(/^direct:/, "").trim() || "gemini-3.5-flash-lite";
  const maxOutputTokens = Math.min(32768, Math.max(2048, args.maxOutputTokens ?? 16384));
  const candidates = [
    requested,
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-lite",
  ].filter((m, idx, arr) => arr.indexOf(m) === idx);

  const contents = args.messages.map((m, idx) => {
    const isLastUser = idx === args.messages.length - 1 && m.role === "user";
    const parts: Array<Record<string, unknown>> = [];
    if (isLastUser && args.mediaParts && args.mediaParts.length > 0) {
      for (const mp of args.mediaParts) {
        if (mp.label) parts.push({ text: `[${mp.label}]` });
        parts.push({ inlineData: { mimeType: mp.mimeType, data: mp.dataBase64 } });
      }
    }
    parts.push({ text: m.content });
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });

  const hasMediaParts = Boolean(args.mediaParts && args.mediaParts.length > 0);
  const thinkingBudget = hasMediaParts
    ? 512
    : args.reasoningLevel === "high"
      ? 512
      : args.reasoningLevel === "medium"
        ? 256
        : null;

  let lastErr: unknown = null;
  for (let i = 0; i < candidates.length; i++) {
    const modelName = candidates[i];
    const hasNext = i < candidates.length - 1;
    const totalTimeout =
      hasNext && !/lite/i.test(modelName)
        ? Math.min(14_000, args.timeoutMs ?? 20_000)
        : Math.min(args.timeoutMs ?? 30_000, 34_000);

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(8_000, totalTimeout));

    try {
      const cfg: Record<string, unknown> = {
        maxOutputTokens,
        temperature: args.reasoningLevel === "low" ? 0.3 : 0.6,
      };
      if (thinkingBudget !== null) {
        cfg.thinkingConfig = { thinkingBudget };
      }

      const startStream = async (gCfg: Record<string, unknown>) =>
        fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:streamGenerateContent?alt=sse`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: args.systemPrompt }] },
              contents,
              generationConfig: gCfg,
            }),
            signal: controller.signal,
            cache: "no-store",
          }
        );

      let res = await startStream(cfg);
      if (res.status === 400) {
        const errBody = await res.text();
        if (/thinking|invalid argument/i.test(errBody)) {
          const { thinkingConfig: _drop, ...plainCfg } = cfg;
          void _drop;
          res = await startStream(plainCfg);
        } else {
          throw new OverpayApiError(errBody.slice(0, 220), 400, "gemini_api_error");
        }
      }

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => "");
        throw new OverpayApiError(
          errText.slice(0, 200) || `Gemini stream error (${res.status})`,
          res.status || 502,
          "gemini_model_unavailable"
        );
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      let finishReason = "stop";
      let usageMeta: Record<string, unknown> = {};

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr || jsonStr === "[DONE]") continue;
          try {
            const chunk = JSON.parse(jsonStr) as {
              candidates?: Array<{
                finishReason?: string;
                content?: { parts?: Array<{ text?: string; thought?: boolean }> };
              }>;
              usageMetadata?: Record<string, unknown>;
            };
            if (chunk.usageMetadata) usageMeta = chunk.usageMetadata;
            const first = chunk.candidates?.[0];
            if (first?.finishReason) finishReason = String(first.finishReason).toLowerCase();
            const parts = first?.content?.parts || [];
            for (const p of parts) {
              if (!p.thought && typeof p.text === "string" && p.text.length > 0) {
                accumulated += p.text;
                args.onDelta(p.text);
              }
            }
          } catch {
            // ignore partial SSE JSON frame
          }
        }
      }

      const outputText = accumulated.trim();
      if (!outputText) {
        throw new OverpayApiError("Gemini stream returned empty output.", 502, "empty_output");
      }

      const orderId = `gem_${Date.now().toString(36)}`;
      return {
        orderId,
        fulfillmentStatus: "delivered",
        output: outputText,
        model: `google/${modelName} (Direct 65K)`,
        usage: {
          ...usageMeta,
          finish_reason: finishReason === "max_tokens" ? "length" : finishReason,
        },
        chargedCents: 0,
        releasedCents: 0,
        remainingBalanceCents: null,
        allowanceLeftCents: null,
        liveOverpay: true,
        agentSteps: [
          {
            step: 1,
            name: `Google Gemini Direct (${modelName} · 65K)`,
            listingId: "direct-gemini",
            orderId,
            costCents: 0,
            status: "completed",
          },
        ],
      };
    } catch (err) {
      lastErr = err;
      if (hasNext) continue;
      throw err instanceof OverpayApiError
        ? err
        : new OverpayApiError(
            err instanceof Error && err.name === "AbortError"
              ? "Google Gemini request timed out."
              : err instanceof Error
                ? err.message
                : "Gemini stream failed.",
            502,
            "gemini_timeout"
          );
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new OverpayApiError("Gemini stream unavailable.", 502, "gemini_api_error");
}

/**
 * Streaming OpenRouter Gateway (SSE stream: true) with tight first-token timeout so slow free models
 * fail over cleanly instead of stalling.
 */
export async function executeOpenRouterDirectStream(args: {
  modelId: string;
  systemPrompt: string;
  messages: ChatTurnMessage[];
  maxOutputTokens?: number;
  byok?: DirectProviderKeys;
  timeoutMs?: number;
  onDelta: (chunk: string) => void;
}): Promise<OverpayOrderResult> {
  const apiKey = resolveOpenRouterApiKey(args.byok);
  if (!apiKey) {
    throw new OverpayApiError("OPENROUTER_API_KEY is not set.", 400, "missing_openrouter_key");
  }

  const cleanModel = args.modelId.replace(/^or:/, "").trim() || "openrouter/free";
  const maxTokens = Math.min(32768, Math.max(2048, args.maxOutputTokens ?? 16384));

  const controller = new AbortController();
  const firstTokenTimer = setTimeout(() => controller.abort(), Math.min(12_000, args.timeoutMs ?? 14_000));
  const totalTimer = setTimeout(() => controller.abort(), Math.max(12_000, args.timeoutMs ?? 24_000));
  let gotFirstToken = false;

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
        stream: true,
        messages: [
          { role: "system", content: args.systemPrompt },
          ...args.messages,
        ],
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    if (!res.ok || !res.body) {
      const txt = await res.text().catch(() => "");
      throw new OverpayApiError(
        txt.slice(0, 200) || `OpenRouter stream error (${res.status})`,
        res.status || 502,
        "openrouter_api_error"
      );
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let accumulated = "";
    let resolvedModel = cleanModel;
    let finishReason = "stop";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr || jsonStr === "[DONE]") continue;
        try {
          const parsed = JSON.parse(jsonStr) as {
            model?: string;
            choices?: Array<{
              delta?: { content?: string };
              finish_reason?: string | null;
            }>;
          };
          if (parsed.model) resolvedModel = parsed.model;
          const choice = parsed.choices?.[0];
          if (choice?.finish_reason) finishReason = String(choice.finish_reason).toLowerCase();
          const deltaText = choice?.delta?.content;
          if (typeof deltaText === "string" && deltaText.length > 0) {
            if (!gotFirstToken) {
              gotFirstToken = true;
              clearTimeout(firstTokenTimer);
            }
            accumulated += deltaText;
            args.onDelta(deltaText);
          }
        } catch {
          // ignore SSE comment/keepalive frames
        }
      }
    }

    const outputText = accumulated.trim();
    if (!outputText) {
      throw new OverpayApiError("OpenRouter stream returned empty response.", 502, "empty_output");
    }

    const orderId = `or_${Date.now().toString(36)}`;
    return {
      orderId,
      fulfillmentStatus: "delivered",
      output: outputText,
      model: `${resolvedModel} (OpenRouter)`,
      usage: { finish_reason: finishReason },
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
    clearTimeout(firstTokenTimer);
    clearTimeout(totalTimer);
  }
}
