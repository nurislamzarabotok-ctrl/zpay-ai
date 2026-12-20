import vm from "node:vm";
import {
  AgentPlanStep,
  ArtifactFile,
  detectTruncatedOutput,
  extractArtifactsFromMarkdown,
  extractPlanFromMarkdown,
  stitchContinuation,
  stripProtocolBlocksFromChat,
} from "@/lib/artifacts/parser";
import {
  PrivateImageResult,
  runPrivateWebSearch,
  searchDuckDuckGo,
  searchPrivateImages,
} from "@/lib/browser/search";
import {
  DirectProviderKeys,
  executeGeminiDirect,
  executeOpenRouterDirect,
  isGeminiDirectConfigured,
  isOpenRouterConfigured,
} from "@/lib/ai/directProviders";
import {
  AgentStepTrace,
  buildOverpayAmazonUrl,
  executeOverpayInferenceOrder,
  extractSearchQuery,
  getModelSpec,
  isOverpayConfigured,
  OVERPAY_AI_INFERENCE_LISTING_ID,
  OVERPAY_AMAZON_SEARCH_LISTING_ID,
  OverpayApiError,
  OverpayOrderResult,
  RecommendedProduct,
  runOverpayAmazonSearch,
} from "@/lib/overpay/client";
import { ChatTurnMessage } from "@/lib/security/guard";

export type ReasoningLevel = "low" | "medium" | "high";

export interface OrchestratorInput {
  invoiceId: string;
  messages: ChatTurnMessage[];
  attachments: Array<{ name: string; content: string }>;
  requestedModel: string;
  reasoningLevel: ReasoningLevel;
  mode: string;
  locale: "en" | "ru" | "kz";
  useAmazonSearch: boolean;
  useWebSearch: boolean;
  useFileGenerator: boolean;
  spendAuthorizationId?: string;
  byok?: DirectProviderKeys;
}

export interface OrchestratorResult {
  liveOverpay: boolean;
  orderId: string;
  model: string;
  output: string;
  cleanOutput: string;
  refinedPrompt: string | null;
  planSteps: AgentPlanStep[];
  chargedCents: number;
  remainingBalanceCents: number | null;
  products: RecommendedProduct[];
  images: PrivateImageResult[];
  webSources: Array<{ title: string; url: string; snippet: string }>;
  artifacts: ArtifactFile[];
  agentSteps: AgentStepTrace[];
  elapsedMs: number;
}

// Hard wall-clock deadline strictly under Vercel Hobby 60s serverless ceiling so connections NEVER drop or hang 90s!
const TOTAL_DEADLINE_MS = 48_000;

const MODE_PROMPTS: Record<string, string> = {
  general:
    "You are ZPayAI, a private zero-retention AI workspace agent powered by shielded Zcash & Overpay. Reply in the user's exact language (Russian, English, or Kazakh). Be concise, accurate, and practical. NEVER invent or guess Markdown image URLs (![...](https://...)) from memory — ZPayAI automatically renders verified photos when available.",
  "privacy-code-audit":
    "You are a senior Zcash & security engineer. Reply in the user's language. Identify security/privacy flaws with concrete fixed code.",
  "contract-redflag":
    "You are a contract risk reviewer (not a lawyer; include a brief disclaimer). Highlight red flags and safer wording concisely.",
  "kz-ru-en-translator":
    "You are a native executive translator across Kazakh, Russian, and English. Label each language clearly.",
};

// Deliberately crisp (~950 chars) so reasoning-capable models spend tokens on VISIBLE CODE, not over-thinking rules!
const STRUCTURED_AGENT_RULES = `
FORMAT PROTOCOL:
- For builds, apps, games, multi-file projects, or reports, start with a 3-item checklist:
:::plan
- [x] Step 1
- [x] Step 2
- [x] Step 3
:::endplan
- Deliver EVERY requested file inside:
:::file path="folder/filename.ext"
<complete runnable content>
:::endfile
- Write a 2-sentence summary ONCE before :::file (nothing after :::endfile).
- HTML / 2D & 3D GAMES: 100% self-contained single-file HTML5 Canvas/WebGL (ZERO external CDN scripts or images!), compact (~130–220 lines so it ALWAYS finishes completely with </script></body></html>:::endfile in one pass). Use pure ASCII JS identifiers, declare all let state variables BEFORE init/reset, use document.getElementById('...'), consistent map wall chars, spawn 3D players in an open corridor facing down the hallway (never nose-first into a wall!), keyboard controls + HUD + Restart button.
- WORD (.doc/.docx): write clean Markdown (headings, bullets, tables) inside :::file path="docs/name.doc" — never raw HTML/XML boilerplate.`;

export function isHeavyBuildPrompt(prompt: string): boolean {
  return /\b(3d|webgl|canvas|game|tetris|snake|shooter|maze|race|racing|platformer|html|css|javascript|typescript|react|next\.js|python|rust|solidity|app|website|landing|calculator|dashboard|multi.?file|project|folder|fix bug|refactor|report|word|docx|essay|document)\b|(3д|3d|игр|тетрис|змейк|шутер|лабиринт|гонк|сайт|лендинг|приложен|код|скрипт|програм|проект|папк|файл|исправ|калькулятор|отч[её]т|документ|ворд|справк|таблиц)/i.test(
    prompt
  );
}

function shouldAutoWebSearch(prompt: string): boolean {
  if (isHeavyBuildPrompt(prompt)) return false;
  return /\b(current|today|latest|recent|news|price|geopolitic|2025|2026|weather|rate)\b|(текущ|сейчас|сегодня|новост|геополитик|последн|курс|актуальн|событ|қазір|бүгін|жаңалық|соңғы|бағам)/i.test(
    prompt
  );
}

function isPhotoRequestPrompt(prompt: string): boolean {
  if (isHeavyBuildPrompt(prompt)) return false;
  return (
    /(отправ\w*|покаж\w*|пришл\w*|скин\w*|найд\w*|да[йт]\w*|сдела\w*|сурет|жібер|көрсет|send|show|find|give).{0,24}(фото|фотк|картинк|изображен|сурет|photo|picture|image|pic)/i.test(
      prompt
    ) ||
    /^(фото|фотки|картинки|сурет|photos? of|pictures? of|images? of)\s+/i.test(prompt.trim())
  );
}

/**
 * Empirically verified live Overpay routing order (zero global cooldown poisoning!):
 * - Heavy builds/3D/multi-file/Word: GPT-6 Luna (fast, complete) -> retry GPT-6 Luna -> Llama 3.3 70B (0% hidden reasoning) -> Claude Haiku (for concise docs/multi-file)
 * - Short Q&A / chat: GPT-6 Luna -> Claude Haiku (1.6s!) -> Llama 3.3 70B -> DeepSeek Flash
 */
function buildAttemptQueue(args: {
  requestedModel: string;
  heavyTask: boolean;
}): string[] {
  // Multi-provider diverse routing: puts fast low/zero-reasoning models first,
  // retries them once after polite backoff, and includes all live backup providers so
  // no single Overpay upstream provider outage can ever break a turn!
  const heavyChain = [
    "~openai/gpt-luna-latest",
    "meta-llama/llama-3.3-70b-instruct",
    "~openai/gpt-mini-latest",
    "~google/gemini-flash-latest",
    "~openai/gpt-luna-latest",
    "meta-llama/llama-3.3-70b-instruct",
    "~deepseek/deepseek-flash-latest",
    "~anthropic/claude-haiku-latest",
  ];

  const fastChain = [
    "~openai/gpt-luna-latest",
    "~anthropic/claude-haiku-latest",
    "meta-llama/llama-3.3-70b-instruct",
    "~deepseek/deepseek-flash-latest",
    "~openai/gpt-mini-latest",
    "~google/gemini-flash-latest",
  ];

  const base = args.heavyTask ? heavyChain : fastChain;
  if (args.requestedModel && args.requestedModel !== "auto") {
    if (args.requestedModel === base[0]) return base;
    return [args.requestedModel, ...base].slice(0, 9);
  }
  return base;
}

/**
 * Pure 0ms server-side JS syntax validator for generated HTML artifacts (parses only, never executes).
 */
function findHtmlJsSyntaxError(html: string): string | null {
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)];
  for (const m of scripts) {
    const code = m[1] || "";
    if (!code.trim()) continue;
    try {
      new vm.Script(code);
    } catch (err) {
      return err instanceof Error ? err.message : String(err);
    }
  }
  return null;
}

async function runResilientInference(args: {
  systemPrompt: string;
  messages: ChatTurnMessage[];
  attemptQueue: string[];
  requestedModel: string;
  maxTokensOverride?: number;
  spendAuthorizationId?: string;
  sessionId?: string;
  deadlineMs: number;
  perAttemptCapMs?: number;
}): Promise<OverpayOrderResult> {
  let lastErr: unknown = null;
  let totalCost = 0;
  let substantiveAttempts = 0;

  for (let i = 0; i < args.attemptQueue.length; i++) {
    const remaining = args.deadlineMs - Date.now();
    if (remaining < 9_000 || substantiveAttempts >= 2) break;

    if (i > 0) {
      const backoffMs = Math.min(2200, 1000 + i * 250);
      await new Promise((r) => setTimeout(r, backoffMs));
    }

    const candidate = args.attemptQueue[i];
    const spec = getModelSpec(candidate);
    const maxTokens = args.maxTokensOverride
      ? Math.min(spec.maxTokens, args.maxTokensOverride)
      : spec.maxTokens;

    const attemptTimeout = Math.min(
      candidate === "meta-llama/llama-3.3-70b-instruct"
        ? Math.max(args.perAttemptCapMs ?? 55_000, 72_000)
        : (args.perAttemptCapMs ?? 48_000),
      remaining - 1_500
    );

    const tAttempt = Date.now();
    try {
      const res = await executeOverpayInferenceOrder({
        systemPrompt: args.systemPrompt,
        messages: args.messages,
        model: candidate,
        maxTokens,
        authorizationCents: spec.authCents,
        spendAuthorizationId: args.spendAuthorizationId,
        sessionId: args.sessionId,
        timeoutMs: attemptTimeout,
      });

      substantiveAttempts++;
      totalCost = Number((totalCost + res.chargedCents).toFixed(4));
      if (res.output && res.output.trim().length > 0) {
        const recovered =
          args.requestedModel !== "auto" && args.requestedModel !== candidate;
        return {
          ...res,
          chargedCents: totalCost,
          agentSteps: [
            {
              step: 1,
              name: recovered
                ? `Auto-Recovery (${args.requestedModel} → ${res.model})`
                : `Overpay AI (${res.model})`,
              listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
              orderId: res.orderId,
              costCents: totalCost,
              status: "completed",
            },
          ],
        };
      }

      lastErr = new OverpayApiError(
        `Model ${candidate} returned empty output (reasoning tokens exhausted).`,
        502,
        "empty_output"
      );
    } catch (err) {
      lastErr = err;
      // Fast $0 upstream_unavailable (<6s) does NOT burn a substantive attempt slot!
      const isFastRejection =
        err instanceof OverpayApiError &&
        err.code === "upstream_unavailable" &&
        Date.now() - tAttempt < 6_000;
      if (!isFastRejection) {
        substantiveAttempts++;
      }
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new OverpayApiError(
        "No Overpay AI model responded within the time budget. Please retry.",
        504,
        "all_models_failed"
      );
}

async function runShoppingOrchestration(args: {
  userPrompt: string;
  history: ChatTurnMessage[];
  requestedModel: string;
  spendAuthorizationId?: string;
  sessionId: string;
  deadlineMs: number;
}): Promise<OverpayOrderResult> {
  const searchQuery = extractSearchQuery(args.userPrompt);
  let products: RecommendedProduct[] = [];
  let searchStepName = `Overpay Amazon Search ("${searchQuery}")`;
  let searchCostCents = 0;
  let searchOrderId = `web_amz_${Date.now()}`;
  let rawSearchOutput = "";

  try {
    const searchRes = await runOverpayAmazonSearch(searchQuery, 15_000);
    products = searchRes.products || [];
    searchCostCents = searchRes.chargedCents;
    searchOrderId = searchRes.orderId;
    rawSearchOutput = searchRes.output;
  } catch {
    searchStepName = `Live Amazon Fallback ("${searchQuery}")`;
    const queryWords = searchQuery
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    const ddgHits = await searchDuckDuckGo(`amazon.com/dp ${searchQuery}`, "duckduckgo");
    const seen = new Set<string>();
    for (const hit of ddgHits) {
      const m = hit.url.match(/\/dp\/([A-Z0-9]{10})/i);
      if (!m) continue;
      const asin = m[1].toUpperCase();
      if (seen.has(asin)) continue;
      const hay = `${hit.title} ${hit.snippet}`.toLowerCase();
      if (queryWords.length > 0 && !queryWords.some((w) => hay.includes(w))) continue;
      seen.add(asin);
      const priceMatch = `${hit.title} ${hit.snippet}`.match(/\$\d[\d,]*(?:\.\d{2})?/);
      products.push({
        title:
          hit.title.replace(/\s*[-:|]\s*Amazon\.com.*$/i, "").trim() ||
          `Amazon Product (${asin})`,
        price: priceMatch ? priceMatch[0] : undefined,
        ...buildOverpayAmazonUrl(asin),
      });
      if (products.length >= 4) break;
    }
    if (products.length === 0) {
      products.push({
        title: `Search "${searchQuery}" on Amazon via Overpay`,
        ...buildOverpayAmazonUrl(searchQuery),
      });
    }
  }

  const catalogDigest =
    products.length > 0
      ? products
          .map(
            (p, idx) =>
              `${idx + 1}. ${p.title} | Price: ${p.price || "Check Overpay"} | Rating: ${p.rating || "N/A"} | ASIN: ${p.asin || "search"}`
          )
          .join("\n")
      : rawSearchOutput.slice(0, 2200);

  const attemptQueue = buildAttemptQueue({
    requestedModel: args.requestedModel,
    heavyTask: false,
  });

  try {
    const analysisRes = await runResilientInference({
      attemptQueue,
      requestedModel: args.requestedModel,
      maxTokensOverride: 2048,
      spendAuthorizationId: args.spendAuthorizationId,
      sessionId: args.sessionId,
      deadlineMs: args.deadlineMs,
      perAttemptCapMs: 25_000,
      systemPrompt:
        "You are ZPayAI Private Shopping Concierge powered by Overpay & Zcash. Given live Amazon listings, write a concise Markdown comparison table (Product, Price, Best For) and a clear #1 recommendation in the exact language of the user. Clickable private Zcash checkout cards appear directly below your answer.",
      messages: [
        ...args.history.slice(0, -1).slice(-4),
        {
          role: "user",
          content: `User request: ${args.userPrompt}\n\nLive Amazon catalog for "${searchQuery}":\n${catalogDigest}`,
        },
      ],
    });

    const totalCost = Number((searchCostCents + analysisRes.chargedCents).toFixed(4));
    return {
      ...analysisRes,
      chargedCents: totalCost,
      products,
      agentSteps: [
        {
          step: 1,
          name: searchStepName,
          listingId: OVERPAY_AMAZON_SEARCH_LISTING_ID,
          orderId: searchOrderId,
          costCents: searchCostCents,
          status: "completed",
        },
        ...(analysisRes.agentSteps || []).map((s, idx) => ({ ...s, step: idx + 2 })),
      ],
    };
  } catch {
    const fallbackMd = [
      `### Private Amazon Results for "${searchQuery}"`,
      ``,
      ...products.map((p, i) => `${i + 1}. **${p.title}** ${p.price ? `— ${p.price}` : ""}`),
      ``,
      `Click any card below to pay privately in Zcash via Overpay.`,
    ].join("\n");

    return {
      orderId: searchOrderId,
      fulfillmentStatus: "delivered",
      output: fallbackMd,
      model: "overpay/amazon-product-search",
      usage: { products_found: products.length },
      chargedCents: searchCostCents,
      releasedCents: 0,
      remainingBalanceCents: null,
      allowanceLeftCents: null,
      liveOverpay: true,
      products,
      agentSteps: [
        {
          step: 1,
          name: searchStepName,
          listingId: OVERPAY_AMAZON_SEARCH_LISTING_ID,
          orderId: searchOrderId,
          costCents: searchCostCents,
          status: "completed",
        },
      ],
    };
  }
}

function buildSandboxReply(input: OrchestratorInput, startedAt: number): OrchestratorResult {
  const preview = input.messages[input.messages.length - 1].content.slice(0, 140).replace(/\n/g, " ");
  if (input.useAmazonSearch) {
    const sampleProducts: RecommendedProduct[] = [
      {
        title: "YubiKey 5C NFC — USB-C & NFC Hardware Security Key",
        price: "$55.00",
        rating: "4.7/5",
        ...buildOverpayAmazonUrl("B08DHL1YDL"),
      },
      {
        title: "YubiKey Security Key C NFC — FIDO2 & WebAuthn",
        price: "$29.00",
        rating: "4.6/5",
        ...buildOverpayAmazonUrl("B09B2Y73P6"),
      },
    ];
    const raw = `:::plan\n- [x] Searched live Amazon catalog via Overpay\n- [x] Compared top hardware options\n- [x] Generated private ZEC checkout links\n:::endplan\n### Private Shopping Comparison *(Sandbox Preview)*\n\nSearched for **"${preview}"** — click any card below to buy privately with Zcash.`;
    return {
      liveOverpay: false,
      orderId: `sim_${input.invoiceId}`,
      model: "sandbox/preview",
      output: raw,
      cleanOutput: stripProtocolBlocksFromChat(raw),
      refinedPrompt: null,
      planSteps: extractPlanFromMarkdown(raw),
      chargedCents: 3.3,
      remainingBalanceCents: null,
      products: sampleProducts,
      images: [],
      webSources: [],
      artifacts: [],
      agentSteps: [
        {
          step: 1,
          name: "Overpay Amazon Search",
          listingId: OVERPAY_AMAZON_SEARCH_LISTING_ID,
          orderId: `sim_amz_${input.invoiceId}`,
          costCents: 3,
          status: "simulated",
        },
      ],
      elapsedMs: Date.now() - startedAt,
    };
  }

  const raw = `:::plan\n- [x] Processed prompt ephemerally in RAM\n- [x] Prepared response with SHA-256 receipt\n:::endplan\n### Private AI Response *(Sandbox Preview)*\n\nProcessed **"${preview}"** with zero server storage. Add \`OVERPAY_API_KEY\` in \`.env.local\` for live Overpay AI models.`;
  return {
    liveOverpay: false,
    orderId: `sim_${input.invoiceId}`,
    model: "sandbox/preview",
    output: raw,
    cleanOutput: stripProtocolBlocksFromChat(raw),
    refinedPrompt: null,
    planSteps: extractPlanFromMarkdown(raw),
    chargedCents: 0.5,
    remainingBalanceCents: null,
    products: [],
    images: [],
    webSources: [],
    artifacts: [],
    agentSteps: [
      {
        step: 1,
        name: "Overpay AI Inference (Sandbox)",
        listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
        orderId: `sim_${input.invoiceId}`,
        costCents: 0.5,
        status: "simulated",
      },
    ],
    elapsedMs: Date.now() - startedAt,
  };
}

export async function orchestratePrivateChat(
  input: OrchestratorInput
): Promise<OrchestratorResult> {
  const startedAt = Date.now();
  const deadlineMs = startedAt + TOTAL_DEADLINE_MS;
  const hasOverpay = isOverpayConfigured();
  const hasGemini = isGeminiDirectConfigured(input.byok);
  const hasOpenRouter = isOpenRouterConfigured(input.byok);

  if (!hasOverpay && !hasGemini && !hasOpenRouter) {
    return buildSandboxReply(input, startedAt);
  }

  const lastUserPrompt = input.messages[input.messages.length - 1].content;
  const attachmentBlock = input.attachments
    .slice(0, 3)
    .map(
      (a) =>
        `[Attached file: ${String(a.name || "file").slice(0, 120)}]\n${String(a.content || "").slice(0, 8000)}`
    )
    .join("\n\n");

  const hasPriorArtifact = input.messages.some(
    (m) => m.role === "assistant" && /:::file|<!doctype html|<canvas/i.test(m.content)
  );
  const isFollowUpUpgrade =
    hasPriorArtifact &&
    /\b(improve|upgrade|add|fix|update|change|enhance|sound|menu|texture|model|map)\b|(улучш|доработ|добав|исправ|измени|обнов|передел|звук|меню|текстур|модель|карт|управлен)/i.test(
      lastUserPrompt
    );
  const heavyTask = isHeavyBuildPrompt(lastUserPrompt) || isFollowUpUpgrade;
  const hasAttachment = input.attachments.length > 0;

  if (input.useAmazonSearch) {
    const shopRes = await runShoppingOrchestration({
      userPrompt: lastUserPrompt,
      history: input.messages,
      requestedModel: input.requestedModel,
      spendAuthorizationId: input.spendAuthorizationId,
      sessionId: input.invoiceId,
      deadlineMs,
    });
    return {
      liveOverpay: true,
      orderId: shopRes.orderId,
      model:
        input.requestedModel === "auto" ? `Auto → ${shopRes.model}` : shopRes.model,
      output: shopRes.output,
      cleanOutput: stripProtocolBlocksFromChat(shopRes.output),
      refinedPrompt: null,
      planSteps: extractPlanFromMarkdown(shopRes.output),
      chargedCents: shopRes.chargedCents,
      remainingBalanceCents: shopRes.remainingBalanceCents,
      products: shopRes.products || [],
      images: [],
      webSources: [],
      artifacts: extractArtifactsFromMarkdown(shopRes.output),
      agentSteps: shopRes.agentSteps || [],
      elapsedMs: Date.now() - startedAt,
    };
  }

  let systemPrompt = MODE_PROMPTS[input.mode] || MODE_PROMPTS.general;
  if (input.useFileGenerator) {
    systemPrompt += STRUCTURED_AGENT_RULES;
  }
  if (input.reasoningLevel === "low") {
    systemPrompt += "\nBe direct, fast, and concise.";
  } else if (input.reasoningLevel === "high") {
    systemPrompt +=
      "\nVerify all variable declarations, ASCII identifiers, DOM IDs, and closing tags before finishing so code runs cleanly on first launch.";
  }

  const preSteps: AgentStepTrace[] = [];
  let refinedPrompt: string | null = null;
  let extraCostCents = 0;
  let effectivePrompt = lastUserPrompt;

  // 1. High Reasoning Prompt Optimizer: ONLY expand short/rough prompts (< 110 chars) when NOT using Direct Gemini 3.5
  // (Gemini 3.5 already has native fast reasoning — skipping an extra Overpay call saves 10-20s on follow-ups!)
  if (input.reasoningLevel === "high" && lastUserPrompt.length < 110 && !hasGemini && !hasPriorArtifact) {
    try {
      const refRes = await runResilientInference({
        attemptQueue: ["~anthropic/claude-haiku-latest", "~openai/gpt-luna-latest"],
        requestedModel: "auto",
        maxTokensOverride: 320,
        spendAuthorizationId: input.spendAuthorizationId,
        sessionId: input.invoiceId,
        deadlineMs: Math.min(deadlineMs, Date.now() + 10_000),
        perAttemptCapMs: 8_000,
        systemPrompt:
          "Expand the user's short request into 3 concise technical bullet points (under 50 words) in the SAME language. Output ONLY the bullets.",
        messages: [{ role: "user", content: lastUserPrompt }],
      });
      if (refRes.output && refRes.output.length > 15) {
        refinedPrompt = refRes.output;
        effectivePrompt = `${lastUserPrompt}\n\n[Refined spec]:\n${refinedPrompt}`;
        extraCostCents += refRes.chargedCents;
        preSteps.push({
          step: preSteps.length + 1,
          name: `Prompt Optimizer (${refRes.model})`,
          listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
          orderId: refRes.orderId,
          costCents: refRes.chargedCents,
          status: "completed",
        });
      }
    } catch {
      // Non-blocking
    }
  }

  // 2. Private HD Photo Gallery Search (when user asks to show/send photos!)
  let chatImages: PrivateImageResult[] = [];
  if (!hasAttachment && isPhotoRequestPrompt(lastUserPrompt)) {
    try {
      chatImages = await searchPrivateImages(lastUserPrompt);
      if (chatImages.length > 0) {
        preSteps.push({
          step: preSteps.length + 1,
          name: `Private HD Photo Gallery (${chatImages.length} photos)`,
          listingId: "private-photo-search",
          orderId: `img_${Date.now()}`,
          costCents: 0,
          status: "completed",
        });
      }
    } catch {
      // Non-blocking
    }
  }

  // 2b. Private Web Search (skipped on pure coding/3D builds, photo requests, or uploaded files!)
  let webSources: Array<{ title: string; url: string; snippet: string }> = [];
  const autoSearchTriggered =
    !heavyTask && !hasAttachment && chatImages.length === 0 && shouldAutoWebSearch(lastUserPrompt);
  const runWeb =
    !heavyTask &&
    !hasAttachment &&
    chatImages.length === 0 &&
    (autoSearchTriggered || (input.useWebSearch && input.reasoningLevel !== "low"));

  if (runWeb) {
    try {
      const searchRes = await runPrivateWebSearch(
        lastUserPrompt.trim().slice(0, 150),
        "duckduckgo",
        input.locale
      );
      webSources = searchRes.results.slice(0, 5).map((r) => ({
        title: r.title,
        url: r.url,
        snippet: r.snippet,
      }));
      if (webSources.length > 0) {
        preSteps.push({
          step: preSteps.length + 1,
          name: autoSearchTriggered
            ? `Auto Web Research (${searchRes.engine})`
            : `Private Web Search (${searchRes.engine})`,
          listingId: "private-web-search",
          orderId: `web_${Date.now()}`,
          costCents: 0,
          status: "completed",
        });
      }
    } catch {
      // Non-blocking
    }
  }

  // 3. Enrich final turn (keep uploaded file body hidden from visible chat bubble!)
  const enrichedMessages: ChatTurnMessage[] = [...input.messages];
  const turnParts: string[] = [effectivePrompt];
  if (attachmentBlock) {
    turnParts.push(`[User uploaded file contents]:\n${attachmentBlock}`);
  }
  if (chatImages.length > 0) {
    turnParts.push(
      `[System note: ${chatImages.length} real HD photos matching the user's request are ALREADY displayed inline as a visual photo gallery directly inside your chat message below! Write a warm, concise 1-2 sentence caption in the user's language (do NOT say you cannot show photos and do NOT paste raw URLs).]`
    );
  }
  if (webSources.length > 0) {
    turnParts.push(
      `[Live private web search snippets]:\n${webSources
        .map((s, i) => `[${i + 1}] ${s.title} (${s.url})\n${s.snippet}`)
        .join("\n\n")}`
    );
  }
  enrichedMessages[enrichedMessages.length - 1] = {
    role: "user",
    content: turnParts.join("\n\n").slice(0, 16_000),
  };

  // 4. Primary Multi-Provider Execution (Direct 65K Gemini / OpenRouter / Overpay + Automatic Turbo Failover)
  let mainRes: OverpayOrderResult;
  const isDirectGeminiReq = input.requestedModel.startsWith("direct:");
  const isOpenRouterReq = input.requestedModel.startsWith("or:");

  if (isDirectGeminiReq) {
    if (hasGemini) {
      mainRes = await executeGeminiDirect({
        modelId: input.requestedModel,
        systemPrompt,
        messages: enrichedMessages,
        reasoningLevel: input.reasoningLevel,
        maxOutputTokens: heavyTask ? 65536 : 16384,
        byok: input.byok,
        timeoutMs: Math.min(60_000, deadlineMs - Date.now() - 2_000),
      });
    } else if (hasOverpay) {
      // Graceful fallback to Overpay if GEMINI_API_KEY is not configured yet
      const fallbackQueue = buildAttemptQueue({ requestedModel: "auto", heavyTask });
      mainRes = await runResilientInference({
        attemptQueue: fallbackQueue,
        requestedModel: input.requestedModel,
        maxTokensOverride: input.reasoningLevel === "low" ? 2048 : undefined,
        spendAuthorizationId: input.spendAuthorizationId,
        sessionId: input.invoiceId,
        deadlineMs,
        perAttemptCapMs: heavyTask ? 50_000 : 35_000,
        systemPrompt,
        messages: enrichedMessages,
      });
    } else {
      throw new OverpayApiError(
        "Add GEMINI_API_KEY in .env.local or Settings → Models (BYOK) to use Direct Gemini 65K.",
        400,
        "missing_gemini_key"
      );
    }
  } else if (isOpenRouterReq) {
    if (hasOpenRouter) {
      try {
        mainRes = await executeOpenRouterDirect({
          modelId: input.requestedModel,
          systemPrompt,
          messages: enrichedMessages,
          maxOutputTokens: heavyTask ? 32768 : 8192,
          byok: input.byok,
          timeoutMs: Math.min(55_000, deadlineMs - Date.now() - 2_000),
        });
      } catch (err) {
        if (input.requestedModel !== "or:openrouter/free") {
          mainRes = await executeOpenRouterDirect({
            modelId: "or:openrouter/free",
            systemPrompt,
            messages: enrichedMessages,
            maxOutputTokens: 16384,
            byok: input.byok,
            timeoutMs: Math.min(40_000, deadlineMs - Date.now() - 2_000),
          });
        } else {
          throw err;
        }
      }
    } else if (hasOverpay) {
      const fallbackQueue = buildAttemptQueue({ requestedModel: "auto", heavyTask });
      mainRes = await runResilientInference({
        attemptQueue: fallbackQueue,
        requestedModel: input.requestedModel,
        maxTokensOverride: input.reasoningLevel === "low" ? 2048 : undefined,
        spendAuthorizationId: input.spendAuthorizationId,
        sessionId: input.invoiceId,
        deadlineMs,
        perAttemptCapMs: heavyTask ? 50_000 : 35_000,
        systemPrompt,
        messages: enrichedMessages,
      });
    } else {
      throw new OverpayApiError(
        "Add OPENROUTER_API_KEY in .env.local or Settings → Models (BYOK) to use OpenRouter.",
        400,
        "missing_openrouter_key"
      );
    }
  } else if (hasOverpay) {
    // Smart Auto Routing inside Vercel 60s budget:
    // - If user has 65K Direct Gemini configured AND asks for a heavy 3D game / multi-file build / upgrade,
    //   use Gemini 3.5 (65K, ~8-14s!) directly so follow-up code upgrades NEVER hit the 60s serverless timeout.
    // - Otherwise, run Overpay Metered AI first (22s cap when turbo failover exists, 48s cap when Overpay-only).
    if (input.requestedModel === "auto" && heavyTask && hasGemini) {
      try {
        mainRes = await executeGeminiDirect({
          modelId: "direct:gemini-3.5-flash-lite",
          systemPrompt,
          messages: enrichedMessages,
          reasoningLevel: input.reasoningLevel,
          maxOutputTokens: 16384,
          byok: input.byok,
          timeoutMs: Math.min(34_000, deadlineMs - Date.now() - 1_500),
        });
      } catch (gemErr) {
        const left = deadlineMs - Date.now();
        if (left >= 15_000) {
          const fallbackQueue = buildAttemptQueue({ requestedModel: "auto", heavyTask }).slice(0, 2);
          mainRes = await runResilientInference({
            attemptQueue: fallbackQueue,
            requestedModel: "auto",
            spendAuthorizationId: input.spendAuthorizationId,
            sessionId: input.invoiceId,
            deadlineMs,
            perAttemptCapMs: Math.min(20_000, left - 1_500),
            systemPrompt,
            messages: enrichedMessages,
          });
        } else {
          throw gemErr;
        }
      }
    } else {
      const rawQueue = buildAttemptQueue({
        requestedModel: input.requestedModel,
        heavyTask,
      });
      const hasTurboBackup = hasGemini || hasOpenRouter;
      const attemptQueue = hasTurboBackup ? rawQueue.slice(0, 2) : rawQueue.slice(0, 5);
      const overpayDeadline = hasTurboBackup
        ? Math.min(deadlineMs, Date.now() + 24_000)
        : deadlineMs;
      try {
        mainRes = await runResilientInference({
          attemptQueue,
          requestedModel: input.requestedModel,
          maxTokensOverride: input.reasoningLevel === "low" ? 2048 : undefined,
          spendAuthorizationId: input.spendAuthorizationId,
          sessionId: input.invoiceId,
          deadlineMs: overpayDeadline,
          perAttemptCapMs: hasTurboBackup ? 20_000 : 42_000,
          systemPrompt,
          messages: enrichedMessages,
        });
      } catch (overpayErr) {
        let failoverRes: OverpayOrderResult | null = null;
        if (hasGemini && deadlineMs - Date.now() >= 12_000) {
          try {
            failoverRes = await executeGeminiDirect({
              modelId: "direct:gemini-3.5-flash-lite",
              systemPrompt,
              messages: enrichedMessages,
              reasoningLevel: input.reasoningLevel,
              maxOutputTokens: heavyTask ? 65536 : 16384,
              byok: input.byok,
              timeoutMs: Math.min(34_000, deadlineMs - Date.now() - 1_500),
            });
          } catch {
            failoverRes = null;
          }
        }
        if (!failoverRes && hasOpenRouter && deadlineMs - Date.now() >= 12_000) {
          failoverRes = await executeOpenRouterDirect({
            modelId: "or:openrouter/free",
            systemPrompt,
            messages: enrichedMessages,
            maxOutputTokens: 16384,
            byok: input.byok,
            timeoutMs: Math.min(30_000, deadlineMs - Date.now() - 1_500),
          });
        }
        if (failoverRes) {
          mainRes = failoverRes;
        } else {
          throw overpayErr;
        }
      }
    }
  } else if (hasGemini) {
    mainRes = await executeGeminiDirect({
      modelId: "direct:gemini-3.5-flash-lite",
      systemPrompt,
      messages: enrichedMessages,
      reasoningLevel: input.reasoningLevel,
      maxOutputTokens: heavyTask ? 65536 : 16384,
      byok: input.byok,
      timeoutMs: Math.min(55_000, deadlineMs - Date.now() - 2_000),
    });
  } else {
    mainRes = await executeOpenRouterDirect({
      modelId: "or:openrouter/free",
      systemPrompt,
      messages: enrichedMessages,
      maxOutputTokens: 16384,
      byok: input.byok,
      timeoutMs: Math.min(55_000, deadlineMs - Date.now() - 2_000),
    });
  }

  let fullOutput = mainRes.output;
  let lastUsage = mainRes.usage || {};
  let totalCostCents = Number((mainRes.chargedCents + extraCostCents).toFixed(4));
  const agentSteps: AgentStepTrace[] = [
    ...preSteps,
    ...(mainRes.agentSteps || []).map((s, idx) => ({ ...s, step: preSteps.length + idx + 1 })),
  ];

  let artifacts = extractArtifactsFromMarkdown(fullOutput);

  // 5. Bounded Auto-Continuation (ONLY if genuinely truncated AND >= 18s left!)
  const truncCheck = detectTruncatedOutput(fullOutput, artifacts, lastUsage);
  if (truncCheck.incomplete && deadlineMs - Date.now() >= 18_000) {
    try {
      const contRes = await runResilientInference({
        attemptQueue: [
          "~openai/gpt-luna-latest",
          "~openai/gpt-luna-latest",
          "meta-llama/llama-3.3-70b-instruct",
        ],
        requestedModel: "auto",
        maxTokensOverride: 4096,
        spendAuthorizationId: input.spendAuthorizationId,
        sessionId: input.invoiceId,
        deadlineMs,
        perAttemptCapMs: Math.min(34_000, deadlineMs - Date.now() - 2_000),
        systemPrompt:
          "Your previous output hit the token limit mid-way. Continue IMMEDIATELY from the exact last character without repeating prior lines. Finish all remaining logic and close all open <script>, </body>, </html>, code fences, and :::endfile tags cleanly.",
        messages: [
          { role: "user", content: lastUserPrompt.slice(0, 1200) },
          { role: "assistant", content: fullOutput.slice(-1600) },
          {
            role: "user",
            content:
              "Continue seamlessly from the exact character where you stopped until every file is 100% complete and closed with :::endfile.",
          },
        ],
      });

      if (contRes.output && contRes.output.trim().length >= 8) {
        fullOutput = stitchContinuation(fullOutput, contRes.output);
        lastUsage = contRes.usage || {};
        artifacts = extractArtifactsFromMarkdown(fullOutput);
        totalCostCents = Number((totalCostCents + contRes.chargedCents).toFixed(4));
        agentSteps.push({
          step: agentSteps.length + 1,
          name: `Auto-Continuation (${truncCheck.reason})`,
          listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
          orderId: contRes.orderId,
          costCents: contRes.chargedCents,
          status: "completed",
        });
      }
    } catch {
      // Keep existing output rather than failing
    }
  }

  // 6. Automatic 0ms JS Syntax Check + Fast Auto-Repair for Generated HTML Apps/Games!
  const firstHtmlIdx = artifacts.findIndex((a) => a.language === "html" && !a.truncated);
  if (firstHtmlIdx >= 0 && deadlineMs - Date.now() >= 14_000) {
    const htmlArt = artifacts[firstHtmlIdx];
    const syntaxErr = findHtmlJsSyntaxError(htmlArt.content);
    if (syntaxErr) {
      try {
        const repairPromptSys = `Fix the JavaScript syntax error in the provided single-file HTML5 app. Return ONLY the fixed complete HTML inside :::file path="${htmlArt.path}" ... :::endfile. Use pure ASCII JS identifiers and zero external scripts.`;
        const repairMsgs: ChatTurnMessage[] = [
          {
            role: "user",
            content: `SyntaxError detected: ${syntaxErr}\n\nFix this complete HTML file:\n${htmlArt.content}`,
          },
        ];
        const repairRes = hasGemini
          ? await executeGeminiDirect({
              modelId: "direct:gemini-3.5-flash-lite",
              systemPrompt: repairPromptSys,
              messages: repairMsgs,
              reasoningLevel: "low",
              maxOutputTokens: 16384,
              byok: input.byok,
              timeoutMs: Math.min(18_000, deadlineMs - Date.now() - 1_500),
            })
          : await runResilientInference({
              attemptQueue: ["~openai/gpt-luna-latest", "meta-llama/llama-3.3-70b-instruct"],
              requestedModel: "auto",
              maxTokensOverride: 4096,
              spendAuthorizationId: input.spendAuthorizationId,
              sessionId: input.invoiceId,
              deadlineMs,
              perAttemptCapMs: Math.min(22_000, deadlineMs - Date.now() - 1_500),
              systemPrompt: repairPromptSys,
              messages: repairMsgs,
            });
        const repairedFiles = extractArtifactsFromMarkdown(repairRes.output);
        const fixedHtml = repairedFiles.find((f) => f.language === "html");
        if (fixedHtml && !findHtmlJsSyntaxError(fixedHtml.content)) {
          artifacts[firstHtmlIdx] = { ...fixedHtml, path: htmlArt.path };
          totalCostCents = Number((totalCostCents + repairRes.chargedCents).toFixed(4));
          agentSteps.push({
            step: agentSteps.length + 1,
            name: `Auto JS Syntax Repair (${repairRes.model})`,
            listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
            orderId: repairRes.orderId,
            costCents: repairRes.chargedCents,
            status: "completed",
          });
        }
      } catch {
        // Non-blocking
      }
    }
  }

  return {
    liveOverpay: true,
    orderId: mainRes.orderId,
    model:
      input.requestedModel === "auto" ? `Auto → ${mainRes.model}` : mainRes.model,
    output: fullOutput,
    cleanOutput: stripProtocolBlocksFromChat(fullOutput),
    refinedPrompt,
    planSteps: extractPlanFromMarkdown(fullOutput),
    chargedCents: totalCostCents,
    remainingBalanceCents: mainRes.remainingBalanceCents,
    products: [],
    images: chatImages,
    webSources,
    artifacts,
    agentSteps,
    elapsedMs: Date.now() - startedAt,
  };
}
