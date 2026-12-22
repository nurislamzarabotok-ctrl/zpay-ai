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
  executeGeminiDirectStream,
  executeOpenRouterDirect,
  executeOpenRouterDirectStream,
  generateImageDirect,
  isGeminiDirectConfigured,
  isOpenRouterConfigured,
  MultimodalMediaPart,
} from "@/lib/ai/directProviders";
import {
  AgentStepTrace,
  buildOverpayAmazonUrl,
  executeOverpayInferenceOrder,
  extractMaxBudgetUsd,
  extractSearchQuery,
  getModelSpec,
  isOverpayConfigured,
  OVERPAY_AI_INFERENCE_LISTING_ID,
  OVERPAY_AMAZON_SEARCH_LISTING_ID,
  OverpayApiError,
  OverpayOrderResult,
  RecommendedProduct,
  runOverpayAmazonSearch,
  searchOverpayShopCatalog,
} from "@/lib/overpay/client";
import { ChatTurnMessage } from "@/lib/security/guard";
import { ActiveSkillPayload } from "@/lib/skills/catalog";

export type ReasoningLevel = "low" | "medium" | "high";

export interface OrchestratorStreamCallbacks {
  onStatus?: (label: string) => void;
  onImages?: (images: PrivateImageResult[]) => void;
  onDelta?: (chunk: string) => void;
}

export interface OrchestratorInput {
  invoiceId: string;
  messages: ChatTurnMessage[];
  attachments: Array<{ name: string; content: string }>;
  mediaParts?: MultimodalMediaPart[];
  activeSkills?: ActiveSkillPayload[];
  requestedModel: string;
  reasoningLevel: ReasoningLevel;
  mode: string;
  locale: "en" | "ru" | "kz" | "es" | "zh" | "de" | "fr" | "tr";
  useAmazonSearch: boolean;
  useWebSearch: boolean;
  useFileGenerator: boolean;
  spendAuthorizationId?: string;
  byok?: DirectProviderKeys;
  callbacks?: OrchestratorStreamCallbacks;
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
    "You are ZPayAI, a senior private AI assistant powered by shielded Zcash & Overpay. Always reply in the user's exact language (Russian, English, or Kazakh). Be sharp, well-structured, and practical: lead with the direct answer, use crisp Markdown headings/bullets when helpful, and avoid generic filler or unnecessary disclaimers. If files, photos, or video frames from this chat are provided, use them directly across follow-up questions and NEVER ask the user to re-upload them. NEVER invent or guess Markdown image URLs (![...](https://...)) from memory — ZPayAI automatically renders verified photos when available.",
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

export function isImageGenRequestPrompt(prompt: string): boolean {
  const p = prompt.trim();
  if (!p || isHeavyBuildPrompt(p)) return false;
  return (
    /(нарисуй\w*|сгенерируй\w*|создай\w*|сделай\w*|придумай\w*).{0,24}(фото|фотк|картинк|изображен|арт\b|иллюстрац|логотип|постер|обложк|обои|аватар)/i.test(
      p
    ) ||
    /(нарисуй\s+(мне\s+)?\S+|сурет\s+сал|сурет\s+жаса|сурет\s+құр)/i.test(p) ||
    /\b(generate|create|draw|paint|render|design)\b.{0,24}\b(image|photo|picture|art|artwork|illustration|logo|poster|wallpaper|avatar)\b/i.test(
      p
    ) ||
    /^(draw|paint|sketch|dibuja|dessine|zeichne|çiz)\s+\S+/i.test(p) ||
    /(画一张|生成图片|生成照片|genera una imagen|génère une image|erstelle ein bild|görsel oluştur)/i.test(p)
  );
}

export function isPhotoRequestPrompt(prompt: string): boolean {
  const p = prompt.trim();
  if (!p || isHeavyBuildPrompt(p) || isImageGenRequestPrompt(p)) return false;
  return (
    /(отправ\w*|покаж\w*|пришл\w*|скин\w*|найд\w*|да[йт]\w*|хочу увидеть|посмотр\w*|сурет|жібер|көрсет|тауып|send|show|find|give|get|fetch|search).{0,28}(фото|фотк|фоток|картинк|изображен|сурет|photo|picture|image|pic|pics|foto|bild|görsel|图片|照片)/i.test(
      p
    ) ||
    /^(фото|фотки|фотку|картинки|картинку|сурет|суреттер|как выглядит|как выглядят|photos? of|pictures? of|images? of|pics? of|what does .{2,40} look like|fotos de|bilder von|photos de|fotoğrafları)/i.test(
      p
    )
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
  mediaParts?: MultimodalMediaPart[];
  byok?: DirectProviderKeys;
  requestedModel: string;
  spendAuthorizationId?: string;
  sessionId: string;
  deadlineMs: number;
}): Promise<OverpayOrderResult> {
  const preSteps: AgentStepTrace[] = [];
  let effectiveQuerySource = args.userPrompt;
  const maxBudgetUsd = extractMaxBudgetUsd(args.userPrompt);

  // 0. Visual Product Recognition: if user uploaded a photo/video in Amazon mode,
  // Gemini 3.5 Vision identifies the exact product name for Overpay Shop + Amazon search!
  if (args.mediaParts && args.mediaParts.length > 0 && isGeminiDirectConfigured(args.byok)) {
    try {
      const visRes = await executeGeminiDirect({
        modelId: "direct:gemini-3.5-flash-lite",
        systemPrompt:
          "Identify the exact commercial product shown in the photo or video frames. Output ONLY a concise 2-5 word English Amazon search query (e.g. 'Sony WH-CH520 wireless headphones' or 'Logitech MX Master 3S mouse').",
        messages: [
          {
            role: "user",
            content: args.userPrompt || "Identify the product shown so I can buy it on Amazon.",
          },
        ],
        mediaParts: args.mediaParts,
        reasoningLevel: "low",
        maxOutputTokens: 120,
        byok: args.byok,
        timeoutMs: 10_000,
      });
      const identified = visRes.output.replace(/["'`\n]/g, " ").trim().slice(0, 60);
      if (identified.length >= 3) {
        effectiveQuerySource = identified;
        preSteps.push({
          step: 1,
          name: `Vision Product Detector ("${identified}")`,
          listingId: "vision-product-detector",
          orderId: visRes.orderId,
          costCents: 0,
          status: "completed",
        });
      }
    } catch {
      // Fall back to text query
    }
  }

  const searchQuery = extractSearchQuery(effectiveQuerySource) || "headphones";
  let products: RecommendedProduct[] = [];
  let searchStepName = `Overpay Shop Catalog ("${searchQuery}")`;
  let searchCostCents = 0;
  let searchOrderId = `shop_${Date.now()}`;
  let rawSearchOutput = "";

  // Run Official Overpay Shop Catalog (instant 0.4s, 800+ live Amazon items shipped by Overpay for ZEC!)
  // in parallel with Paid Overpay Amazon Search ($0.03, 6.5s tight cap so slow worker never stalls chat)
  const [shopSettled, paidSettled] = await Promise.allSettled([
    searchOverpayShopCatalog(searchQuery, maxBudgetUsd),
    isOverpayConfigured()
      ? runOverpayAmazonSearch(searchQuery, 6_500)
      : Promise.reject(new Error("no_overpay")),
  ]);

  const seenKeys = new Set<string>();
  const addUnique = (list: RecommendedProduct[]) => {
    for (const p of list) {
      const key = (p.asin || p.title).toLowerCase().trim();
      if (!key || seenKeys.has(key)) continue;
      seenKeys.add(key);
      products.push(p);
      if (products.length >= 6) break;
    }
  };

  if (paidSettled.status === "fulfilled" && (paidSettled.value.products || []).length > 0) {
    addUnique(paidSettled.value.products || []);
    searchStepName = `Overpay Amazon Search ("${searchQuery}")`;
    searchCostCents = paidSettled.value.chargedCents;
    searchOrderId = paidSettled.value.orderId;
    rawSearchOutput = paidSettled.value.output;
  }

  if (shopSettled.status === "fulfilled" && shopSettled.value.products.length > 0) {
    addUnique(shopSettled.value.products);
    if (searchCostCents === 0) {
      searchStepName = `Overpay Live Shop ("${shopSettled.value.matchedQuery}" · ${shopSettled.value.totalMatches} items)`;
    }
  }

  // If fewer than 2 real items found (very niche item), supplement via clean DuckDuckGo Amazon /dp/ lookup
  if (products.length < 2) {
    const ddgHits = await searchDuckDuckGo(`site:amazon.com/dp ${searchQuery}`, "duckduckgo");
    const ddgProducts: RecommendedProduct[] = [];
    for (const hit of ddgHits) {
      const m = hit.url.match(/\/dp\/([A-Z0-9]{10})/i);
      if (!m) continue;
      const asin = m[1].toUpperCase();
      const priceMatch = `${hit.title} ${hit.snippet}`.match(/\$\d[\d,]*(?:\.\d{2})?/);
      ddgProducts.push({
        title:
          hit.title.replace(/\s*[-:|]\s*Amazon\.com.*$/i, "").trim() ||
          `Amazon Product (${asin})`,
        price: priceMatch ? priceMatch[0] : undefined,
        ...buildOverpayAmazonUrl(asin),
      });
      if (ddgProducts.length >= 4) break;
    }
    addUnique(ddgProducts);
  }

  if (products.length === 0) {
    products.push({
      title: `Search "${searchQuery}" on Amazon via Overpay`,
      ...buildOverpayAmazonUrl(searchQuery),
    });
  }

  const catalogDigest =
    products.length > 0
      ? products
          .map(
            (p, idx) =>
              `${idx + 1}. ${p.title} | Price: ${p.price || "Check Overpay"} | Rating: ${p.rating || "N/A"} | Buy URL: ${p.overpayBuyUrl}`
          )
          .join("\n")
      : rawSearchOutput.slice(0, 2200);

  const attemptQueue = buildAttemptQueue({
    requestedModel: args.requestedModel,
    heavyTask: false,
  });

  const stepSearch: AgentStepTrace = {
    step: preSteps.length + 1,
    name: searchStepName,
    listingId: OVERPAY_AMAZON_SEARCH_LISTING_ID,
    orderId: searchOrderId,
    costCents: searchCostCents,
    status: "completed",
  };

  try {
    const analysisRes = await runResilientInference({
      attemptQueue,
      requestedModel: args.requestedModel,
      maxTokensOverride: 2048,
      spendAuthorizationId: args.spendAuthorizationId,
      sessionId: args.sessionId,
      deadlineMs: args.deadlineMs,
      perAttemptCapMs: 22_000,
      systemPrompt:
        "You are ZPayAI Private Shopping Concierge powered by Overpay & Zcash. Given the live Amazon/Overpay product listings below, write a clean Markdown comparison table (Product | Price | Best For) and a clear #1 recommendation in the exact language of the user. If the user mentioned a lower budget than the top Overpay listings, note the closest match honestly while highlighting the real listed products. Clickable private Zcash checkout cards appear directly below your answer.",
      messages: [
        ...args.history.slice(0, -1).slice(-4),
        {
          role: "user",
          content: `User request: ${args.userPrompt}\n\nLive Overpay / Amazon catalog for "${searchQuery}"${maxBudgetUsd ? ` (user budget: ~$${maxBudgetUsd})` : ""}:\n${catalogDigest}`,
        },
      ],
    });

    const totalCost = Number((searchCostCents + analysisRes.chargedCents).toFixed(4));
    return {
      ...analysisRes,
      chargedCents: totalCost,
      products,
      agentSteps: [
        ...preSteps,
        stepSearch,
        ...(analysisRes.agentSteps || []).map((s, idx) => ({
          ...s,
          step: preSteps.length + idx + 2,
        })),
      ],
    };
  } catch {
    const fallbackMd = [
      `### Live Overpay & Amazon Results for "${searchQuery}"`,
      ``,
      ...products.map((p, i) => `${i + 1}. **${p.title}** ${p.price ? `— ${p.price}` : ""}`),
      ``,
      `Click any card below to preview or pay privately in Zcash via Overpay.`,
    ].join("\n");

    return {
      orderId: searchOrderId,
      fulfillmentStatus: "delivered",
      output: fallbackMd,
      model: "overpay/shop-catalog",
      usage: { products_found: products.length },
      chargedCents: searchCostCents,
      releasedCents: 0,
      remainingBalanceCents: null,
      allowanceLeftCents: null,
      liveOverpay: true,
      products,
      agentSteps: [...preSteps, stepSearch],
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
    .slice(0, 6)
    .map(
      (a) =>
        `[Attached file: ${String(a.name || "file").slice(0, 120)}]\n${String(a.content || "").slice(0, 14000)}`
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
  const wantsImageGen = isImageGenRequestPrompt(lastUserPrompt);
  const wantsPhotoSearch = !wantsImageGen && isPhotoRequestPrompt(lastUserPrompt);
  const refersToUploadedMedia =
    /(это\w*\s+(фото|картинк|видео|скрин)|на\s+(фото|картинк|изображени|скрин)|this\s+(photo|image|video|screenshot)|attached|прикрепл)/i.test(
      lastUserPrompt
    );
  // If user explicitly asks for new internet photos or AI image generation (without referencing a prior upload),
  // don't let old chat-memory photos block photo search/generation!
  const mediaParts =
    (wantsPhotoSearch || wantsImageGen) && !refersToUploadedMedia
      ? []
      : input.mediaParts || [];
  const hasMedia = mediaParts.length > 0;
  const cb = input.callbacks;

  if (input.useAmazonSearch) {
    const shopRes = await runShoppingOrchestration({
      userPrompt: lastUserPrompt,
      history: input.messages,
      mediaParts,
      byok: input.byok,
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
  const activeSkills = (input.activeSkills || []).slice(0, 6);
  if (activeSkills.length > 0) {
    const skillLines = activeSkills
      .map((s) => `- [${s.name}]: ${s.instruction}`)
      .join("\n");
    systemPrompt += `\n\nACTIVE USER SKILLS (YOU MUST STRICTLY APPLY EVERY RULE BELOW IN THIS REPLY):\n${skillLines}`;
  }
  if (input.useFileGenerator && !wantsImageGen && !wantsPhotoSearch) {
    systemPrompt += STRUCTURED_AGENT_RULES;
  }
  if (input.reasoningLevel === "low") {
    systemPrompt += "\nBe direct, fast, and concise.";
  } else if (input.reasoningLevel === "high") {
    systemPrompt +=
      "\nVerify all variable declarations, ASCII identifiers, DOM IDs, and closing tags before finishing so code runs cleanly on first launch.";
  }

  const preSteps: AgentStepTrace[] = [];
  if (activeSkills.length > 0) {
    preSteps.push({
      step: 1,
      name: `Skills (${activeSkills.map((s) => s.name).join(", ").slice(0, 64)})`,
      listingId: "active-skills",
      orderId: `sk_${Date.now().toString(36)}`,
      costCents: 0,
      status: "completed",
    });
  }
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

  // 2. AI Image Generation (when user asks to draw/create/generate a new image)
  //    OR Private HD Internet Photo Search (when user asks to show/send real photos of ANY topic!)
  let chatImages: PrivateImageResult[] = [];
  let generatedImageNote: "generated" | "fallback_real_photos" | null = null;

  if (wantsImageGen) {
    cb?.onStatus?.("Generating image...");
    try {
      const gen = await generateImageDirect({
        prompt: lastUserPrompt,
        byok: input.byok,
        timeoutMs: Math.min(20_000, deadlineMs - Date.now() - 14_000),
      });
      if (gen) {
        chatImages = [
          {
            title: lastUserPrompt.slice(0, 72),
            imageUrl: gen.dataUrl,
            fullUrl: gen.dataUrl,
            source: `ai-generated (${gen.modelName})`,
          },
        ];
        generatedImageNote = "generated";
        cb?.onImages?.(chatImages);
        preSteps.push({
          step: preSteps.length + 1,
          name: `AI Image Generation (${gen.modelName})`,
          listingId: "ai-image-gen",
          orderId: `imggen_${Date.now().toString(36)}`,
          costCents: 0,
          status: "completed",
        });
      } else {
        // Honest graceful fallback: fetch real HD internet photos matching the prompt so the user STILL gets visuals!
        cb?.onStatus?.("Fetching HD visual references...");
        chatImages = await searchPrivateImages(lastUserPrompt);
        if (chatImages.length > 0) {
          generatedImageNote = "fallback_real_photos";
          cb?.onImages?.(chatImages);
          preSteps.push({
            step: preSteps.length + 1,
            name: `Private HD Photo Gallery (${chatImages.length} photos · visual fallback)`,
            listingId: "private-photo-search",
            orderId: `img_${Date.now().toString(36)}`,
            costCents: 0,
            status: "completed",
          });
        }
      }
    } catch {
      // Non-blocking
    }
  } else if (wantsPhotoSearch) {
    cb?.onStatus?.("Searching HD internet photos...");
    try {
      chatImages = await searchPrivateImages(lastUserPrompt);
      if (chatImages.length > 0) {
        cb?.onImages?.(chatImages);
        preSteps.push({
          step: preSteps.length + 1,
          name: `Private HD Photo Gallery (${chatImages.length} photos)`,
          listingId: "private-photo-search",
          orderId: `img_${Date.now().toString(36)}`,
          costCents: 0,
          status: "completed",
        });
      }
    } catch {
      // Non-blocking
    }
  }

  // 2b. Private Web Search (strictly skipped on coding builds, photo requests, uploaded files,
  // or vague short conversational follow-ups like "Give me the one that brings success!")
  let webSources: Array<{ title: string; url: string; snippet: string }> = [];
  const autoSearchTriggered =
    !heavyTask && !hasAttachment && !hasMedia && chatImages.length === 0 && shouldAutoWebSearch(lastUserPrompt);
  const WEB_STOPWORDS = new Set([
    "give", "make", "best", "that", "this", "with", "from", "have", "will", "would", "could",
    "should", "what", "which", "about", "into", "your", "their", "them", "they", "some", "more",
    "good", "great", "success", "idea", "plan", "business", "help", "please", "tell", "write",
    "create", "build", "improve", "change", "continue", "next", "more", "answer", "explain",
    "сделай", "напиши", "улучши", "помоги", "расскажи", "создай", "продолжи", "почему", "какой",
    "какая", "какие", "лучше", "нужно", "можно", "бизнес", "план", "ответ", "пример", "давай",
  ]);
  const promptSearchTokens = lastUserPrompt
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !WEB_STOPWORDS.has(w));
  const isVagueConversationalFollowUp =
    input.messages.length > 1 &&
    lastUserPrompt.trim().length < 95 &&
    !autoSearchTriggered &&
    promptSearchTokens.length < 2;

  const runWeb =
    !heavyTask &&
    !hasAttachment &&
    !hasMedia &&
    chatImages.length === 0 &&
    !isVagueConversationalFollowUp &&
    (autoSearchTriggered ||
      (input.useWebSearch && input.reasoningLevel !== "low" && promptSearchTokens.length >= 2));

  if (runWeb) {
    try {
      const searchPromise = runPrivateWebSearch(
        lastUserPrompt.trim().slice(0, 140),
        "duckduckgo",
        input.locale
      );
      const searchRes = await Promise.race([
        searchPromise,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);
      if (searchRes && Array.isArray(searchRes.results)) {
        // Filter out unrelated random Wikipedia/DDG pages (requires at least 1 meaningful prompt token match!)
        const relevant = searchRes.results.filter((r) => {
          if (promptSearchTokens.length === 0) return false;
          const hay = `${r.title} ${r.snippet}`.toLowerCase();
          const matches = promptSearchTokens.filter((tok) => hay.includes(tok.slice(0, Math.max(4, tok.length - 1))));
          return matches.length >= Math.min(2, promptSearchTokens.length) || (promptSearchTokens.length === 1 && matches.length >= 1);
        });
        webSources = relevant.slice(0, 4).map((r) => ({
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
      }
    } catch {
      // Non-blocking
    }
  }

  const isDirectGeminiReq = input.requestedModel.startsWith("direct:");
  const isOpenRouterReq = input.requestedModel.startsWith("or:");
  const directVisionHandled = hasMedia && hasGemini && (input.requestedModel === "auto" || isDirectGeminiReq);

  // 2c. Multimodal Vision Orchestrator Stage 1:
  // If user attached a photo or video AND chose a non-Gemini model (Overpay GPT/Claude/Llama/OpenRouter),
  // Gemini 3.5 Vision analyzes the visual media first and feeds the structured breakdown to the chosen model!
  let visionBridgeSummary = "";
  if (hasMedia && hasGemini && !directVisionHandled) {
    try {
      const bridgeRes = await executeGeminiDirect({
        modelId: "direct:gemini-3.5-flash-lite",
        systemPrompt:
          "You are ZPayAI Vision Analyzer (Stage 1 of a multi-model orchestrator). Carefully inspect the attached photo or video/keyframes and produce a thorough, factual breakdown: describe all visual details, transcribe any visible text/code/errors verbatim (OCR), and if video frames with timestamps are provided, summarize the timeline chronologically. Write clearly so Stage 2 AI can answer or build from your notes.",
        messages: [
          {
            role: "user",
            content: `User's goal: ${effectivePrompt}\nProvide the complete visual analysis for Stage 2.`,
          },
        ],
        mediaParts,
        reasoningLevel: "low",
        maxOutputTokens: 2048,
        byok: input.byok,
        timeoutMs: Math.min(18_000, deadlineMs - Date.now() - 12_000),
      });
      visionBridgeSummary = bridgeRes.output;
      const isVid = mediaParts.some((m) => m.mimeType.startsWith("video/") || /video frame/i.test(m.label || ""));
      preSteps.push({
        step: preSteps.length + 1,
        name: isVid
          ? `Vision Video Analyzer (${mediaParts.length} part${mediaParts.length > 1 ? "s" : ""})`
          : `Vision Photo Analyzer (Gemini 3.5)`,
        listingId: "multimodal-vision-orchestrator",
        orderId: bridgeRes.orderId,
        costCents: 0,
        status: "completed",
      });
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
  if (visionBridgeSummary) {
    turnParts.push(`[Stage 1 Vision Analysis of user's attached photo/video]:\n${visionBridgeSummary}`);
  } else if (hasMedia && !hasGemini) {
    turnParts.push(
      "[Note: Visual media was attached, but Gemini Vision is not configured on this instance. Tell the user to configure GEMINI_API_KEY in Settings → Models for full photo/video vision analysis.]"
    );
  }
  if (chatImages.length > 0) {
    if (generatedImageNote === "generated") {
      turnParts.push(
        `[System note: An original AI-generated image matching the user's prompt is ALREADY displayed directly inside your chat message below! Write a crisp, helpful 1-2 sentence caption in the user's language (do NOT say you cannot generate images and do NOT output raw URLs).]`
      );
    } else if (generatedImageNote === "fallback_real_photos") {
      turnParts.push(
        `[System note: Native AI image synthesis quota is currently unavailable on this API key, so ZPayAI automatically fetched ${chatImages.length} real HD reference photos from the web and ALREADY displays them inline directly inside your chat message below! Briefly mention in 1 sentence in the user's language that you found real HD photos for their topic (do NOT paste raw URLs).]`
      );
    } else {
      turnParts.push(
        `[System note: ${chatImages.length} real HD photos from the internet matching the user's request are ALREADY displayed inline as a visual photo gallery directly inside your chat message below! Write a warm, concise 1-2 sentence caption in the user's language (do NOT say you cannot show photos and do NOT paste raw URLs).]`
      );
    }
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
    content: turnParts.join("\n\n").slice(0, 42_000),
  };

  // 4. Primary Multi-Provider Execution (Streaming-aware when cb?.onDelta is provided!)
  let mainRes: OverpayOrderResult;
  let streamedDirectly = false;

  const runGeminiSmart = async (opts: {
    modelId: string;
    sysPrompt: string;
    msgs: ChatTurnMessage[];
    media?: MultimodalMediaPart[];
    maxOutputTokens: number;
    timeoutMs: number;
  }): Promise<OverpayOrderResult> => {
    if (cb?.onDelta) {
      let emitted = false;
      const res = await executeGeminiDirectStream({
        modelId: opts.modelId,
        systemPrompt: opts.sysPrompt,
        messages: opts.msgs,
        mediaParts: opts.media,
        reasoningLevel: input.reasoningLevel,
        maxOutputTokens: opts.maxOutputTokens,
        byok: input.byok,
        timeoutMs: opts.timeoutMs,
        onDelta: (chunk) => {
          emitted = true;
          cb.onDelta?.(chunk);
        },
      });
      if (emitted) streamedDirectly = true;
      return res;
    }
    return executeGeminiDirect({
      modelId: opts.modelId,
      systemPrompt: opts.sysPrompt,
      messages: opts.msgs,
      mediaParts: opts.media,
      reasoningLevel: input.reasoningLevel,
      maxOutputTokens: opts.maxOutputTokens,
      byok: input.byok,
      timeoutMs: opts.timeoutMs,
    });
  };

  const runOpenRouterSmart = async (opts: {
    modelId: string;
    maxOutputTokens: number;
    timeoutMs: number;
  }): Promise<OverpayOrderResult> => {
    if (cb?.onDelta) {
      let emitted = false;
      const res = await executeOpenRouterDirectStream({
        modelId: opts.modelId,
        systemPrompt,
        messages: enrichedMessages,
        maxOutputTokens: opts.maxOutputTokens,
        byok: input.byok,
        timeoutMs: opts.timeoutMs,
        onDelta: (chunk) => {
          emitted = true;
          cb.onDelta?.(chunk);
        },
      });
      if (emitted) streamedDirectly = true;
      return res;
    }
    return executeOpenRouterDirect({
      modelId: opts.modelId,
      systemPrompt,
      messages: enrichedMessages,
      maxOutputTokens: opts.maxOutputTokens,
      byok: input.byok,
      timeoutMs: opts.timeoutMs,
    });
  };

  cb?.onStatus?.("Generating response...");

  if (directVisionHandled) {
    const isVid = mediaParts.some((m) => m.mimeType.startsWith("video/") || /video frame/i.test(m.label || ""));
    mainRes = await runGeminiSmart({
      modelId: isDirectGeminiReq ? input.requestedModel : "direct:gemini-3.5-flash-lite",
      sysPrompt:
        systemPrompt +
        (isVid
          ? "\nYou are inspecting a user-uploaded video (or timestamped keyframes extracted from it). Analyze actions, visuals, on-screen text, and timeline accurately in the user's language."
          : "\nYou are inspecting a user-uploaded photo/screenshot. Analyze visual details, text/OCR, code, or UI accurately in the user's language."),
      msgs: enrichedMessages,
      media: mediaParts,
      maxOutputTokens: heavyTask ? 16384 : 8192,
      timeoutMs: Math.min(38_000, deadlineMs - Date.now() - 1_500),
    });
    preSteps.push({
      step: preSteps.length + 1,
      name: isVid
        ? `Multimodal Video Vision (${mediaParts.length} part${mediaParts.length > 1 ? "s" : ""})`
        : "Multimodal Photo Vision (Gemini 3.5)",
      listingId: "multimodal-vision-direct",
      orderId: `vis_${Date.now().toString(36)}`,
      costCents: 0,
      status: "completed",
    });
  } else if (isDirectGeminiReq) {
    if (hasGemini) {
      try {
        mainRes = await runGeminiSmart({
          modelId: input.requestedModel,
          sysPrompt: systemPrompt,
          msgs: enrichedMessages,
          maxOutputTokens: heavyTask ? 32768 : 16384,
          timeoutMs: Math.min(28_000, deadlineMs - Date.now() - 12_000),
        });
      } catch (gemErr) {
        if (hasOverpay && deadlineMs - Date.now() >= 10_000) {
          cb?.onStatus?.("Switching to Overpay backup...");
          const fallbackQueue = buildAttemptQueue({ requestedModel: "auto", heavyTask }).slice(0, 2);
          mainRes = await runResilientInference({
            attemptQueue: fallbackQueue,
            requestedModel: "auto",
            maxTokensOverride: input.reasoningLevel === "low" ? 2048 : undefined,
            spendAuthorizationId: input.spendAuthorizationId,
            sessionId: input.invoiceId,
            deadlineMs,
            perAttemptCapMs: Math.min(20_000, deadlineMs - Date.now() - 1_500),
            systemPrompt,
            messages: enrichedMessages,
          });
        } else {
          throw gemErr;
        }
      }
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
        perAttemptCapMs: heavyTask ? 36_000 : 25_000,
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
      let orResult: OverpayOrderResult | null = null;
      let orLastErr: unknown = null;
      try {
        orResult = await runOpenRouterSmart({
          modelId: input.requestedModel,
          maxOutputTokens: heavyTask ? 16384 : 8192,
          timeoutMs: Math.min(16_000, deadlineMs - Date.now() - 14_000),
        });
      } catch (err) {
        orLastErr = err;
        if (input.requestedModel !== "or:openrouter/free" && deadlineMs - Date.now() >= 18_000) {
          cb?.onStatus?.("Switching OpenRouter route...");
          try {
            orResult = await runOpenRouterSmart({
              modelId: "or:openrouter/free",
              maxOutputTokens: 8192,
              timeoutMs: Math.min(12_000, deadlineMs - Date.now() - 12_000),
            });
          } catch (err2) {
            orLastErr = err2;
          }
        }
      }
      if (!orResult && hasGemini && deadlineMs - Date.now() >= 10_000) {
        cb?.onStatus?.("Switching to Gemini Turbo...");
        try {
          orResult = await runGeminiSmart({
            modelId: "direct:gemini-3.5-flash-lite",
            sysPrompt: systemPrompt,
            msgs: enrichedMessages,
            maxOutputTokens: heavyTask ? 32768 : 16384,
            timeoutMs: Math.min(20_000, deadlineMs - Date.now() - 2_000),
          });
        } catch {
          orResult = null;
        }
      }
      if (!orResult && hasOverpay && deadlineMs - Date.now() >= 8_000) {
        cb?.onStatus?.("Switching to Overpay AI...");
        const fallbackQueue = buildAttemptQueue({ requestedModel: "auto", heavyTask }).slice(0, 2);
        orResult = await runResilientInference({
          attemptQueue: fallbackQueue,
          requestedModel: "auto",
          maxTokensOverride: input.reasoningLevel === "low" ? 2048 : undefined,
          spendAuthorizationId: input.spendAuthorizationId,
          sessionId: input.invoiceId,
          deadlineMs,
          perAttemptCapMs: Math.min(18_000, deadlineMs - Date.now() - 1_500),
          systemPrompt,
          messages: enrichedMessages,
        });
      }
      if (orResult) {
        mainRes = orResult;
      } else {
        throw orLastErr;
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
        perAttemptCapMs: heavyTask ? 36_000 : 25_000,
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
    if (input.requestedModel === "auto" && heavyTask && hasGemini) {
      try {
        mainRes = await runGeminiSmart({
          modelId: "direct:gemini-3.5-flash-lite",
          sysPrompt: systemPrompt,
          msgs: enrichedMessages,
          maxOutputTokens: 32768,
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
          cb?.onStatus?.("Switching to Gemini Turbo...");
          try {
            failoverRes = await runGeminiSmart({
              modelId: "direct:gemini-3.5-flash-lite",
              sysPrompt: systemPrompt,
              msgs: enrichedMessages,
              maxOutputTokens: heavyTask ? 32768 : 16384,
              timeoutMs: Math.min(34_000, deadlineMs - Date.now() - 1_500),
            });
          } catch {
            failoverRes = null;
          }
        }
        if (!failoverRes && hasOpenRouter && deadlineMs - Date.now() >= 12_000) {
          failoverRes = await runOpenRouterSmart({
            modelId: "or:openrouter/free",
            maxOutputTokens: 16384,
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
    mainRes = await runGeminiSmart({
      modelId: "direct:gemini-3.5-flash-lite",
      sysPrompt: systemPrompt,
      msgs: enrichedMessages,
      maxOutputTokens: heavyTask ? 32768 : 16384,
      timeoutMs: Math.min(55_000, deadlineMs - Date.now() - 2_000),
    });
  } else {
    mainRes = await runOpenRouterSmart({
      modelId: "or:openrouter/free",
      maxOutputTokens: 16384,
      timeoutMs: Math.min(55_000, deadlineMs - Date.now() - 2_000),
    });
  }

  // For non-streaming upstream providers (Overpay Metered AI), smoothly emit the completed reply chunks
  if (cb?.onDelta && !streamedDirectly && mainRes.output) {
    const cleanForEmit = stripProtocolBlocksFromChat(mainRes.output) || mainRes.output;
    const chunkSize = Math.max(24, Math.ceil(cleanForEmit.length / 18));
    for (let pos = 0; pos < cleanForEmit.length; pos += chunkSize) {
      cb.onDelta(cleanForEmit.slice(pos, pos + chunkSize));
    }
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
