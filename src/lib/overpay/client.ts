export const OVERPAY_AI_INFERENCE_LISTING_ID = "7d695e95-6c9c-5a26-a685-57fec7f8bfad";
export const OVERPAY_AMAZON_SEARCH_LISTING_ID = "2c588e02-c33d-551b-b8a2-dd513798083d";

export interface OverpayModelSpec {
  id: string;
  label: string;
  provider: string;
  engine?: "auto" | "overpay" | "gemini" | "openrouter";
  estCentsPerCall: number;
  /** Empirically verified max_tokens accepted reliably by the provider */
  maxTokens: number;
  authCents: number;
  /** True if the upstream model burns hidden reasoning_tokens out of max_tokens */
  heavyReasoningBurn?: boolean;
}

/**
 * Curated, whitelisted multi-provider AI catalog:
 * - Overpay Metered AI (primary Zcash self-funding billing layer)
 * - Direct Google Gemini 2.5 (65K output tokens turbo / zero-downtime failover)
 * - OpenRouter Gateway (100+ models including free high-limit coders)
 */
export const OVERPAY_MODELS: readonly OverpayModelSpec[] = [
  {
    id: "auto",
    label: "Auto (Smart Router · Overpay + 65K Failover)",
    provider: "ZPayAI",
    engine: "auto",
    estCentsPerCall: 1,
    maxTokens: 65536,
    authCents: 100,
  },
  // Direct High-Limit Google Gemini (65K output tokens!)
  {
    id: "direct:gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite (65K · Direct Turbo)",
    provider: "Google Direct",
    engine: "gemini",
    estCentsPerCall: 0,
    maxTokens: 65536,
    authCents: 0,
  },
  {
    id: "direct:gemini-3.5-flash",
    label: "Gemini 3.5 Flash (65K · Deep Coding)",
    provider: "Google Direct",
    engine: "gemini",
    estCentsPerCall: 0,
    maxTokens: 65536,
    authCents: 0,
  },
  // OpenRouter Multi-Model Gateway (Verified Live Free High-Context Models)
  {
    id: "or:openrouter/free",
    label: "OpenRouter Auto (Free Smart Router)",
    provider: "OpenRouter",
    engine: "openrouter",
    estCentsPerCall: 0,
    maxTokens: 16384,
    authCents: 0,
  },
  {
    id: "or:z-ai/glm-5.3:free",
    label: "GLM 5.3 (1M Ctx · OpenRouter Free)",
    provider: "OpenRouter",
    engine: "openrouter",
    estCentsPerCall: 0,
    maxTokens: 16384,
    authCents: 0,
  },
  {
    id: "or:nvidia/nemotron-3.5-lightning:free",
    label: "Nemotron 3.5 Lightning (1M · Free)",
    provider: "OpenRouter",
    engine: "openrouter",
    estCentsPerCall: 0,
    maxTokens: 16384,
    authCents: 0,
  },
  // Overpay Metered AI Inference Models (Zcash Self-Funding)
  {
    id: "~openai/gpt-luna-latest",
    label: "GPT-6 Luna (Overpay · OpenAI)",
    provider: "Overpay · OpenAI",
    engine: "overpay",
    estCentsPerCall: 2,
    maxTokens: 4096,
    authCents: 100,
  },
  {
    id: "meta-llama/llama-3.3-70b-instruct",
    label: "Llama 3.3 70B (Overpay · Meta)",
    provider: "Overpay · Meta",
    engine: "overpay",
    estCentsPerCall: 1,
    maxTokens: 4096,
    authCents: 100,
  },
  {
    id: "~openai/gpt-mini-latest",
    label: "GPT Mini (Overpay · OpenAI)",
    provider: "Overpay · OpenAI",
    engine: "overpay",
    estCentsPerCall: 1,
    maxTokens: 4096,
    authCents: 100,
  },
  {
    id: "~google/gemini-flash-latest",
    label: "Gemini Flash (Overpay · Google)",
    provider: "Overpay · Google",
    engine: "overpay",
    estCentsPerCall: 1,
    maxTokens: 4096,
    authCents: 100,
  },
  {
    id: "~anthropic/claude-haiku-latest",
    label: "Claude Haiku (Overpay · Anthropic)",
    provider: "Overpay · Anthropic",
    engine: "overpay",
    estCentsPerCall: 1,
    maxTokens: 4096,
    authCents: 40,
    heavyReasoningBurn: true,
  },
  {
    id: "~anthropic/claude-sonnet-latest",
    label: "Claude Sonnet (Overpay · Anthropic)",
    provider: "Overpay · Anthropic",
    engine: "overpay",
    estCentsPerCall: 4,
    maxTokens: 4096,
    authCents: 120,
  },
  {
    id: "~deepseek/deepseek-flash-latest",
    label: "DeepSeek Flash (Overpay · DeepSeek)",
    provider: "Overpay · DeepSeek",
    engine: "overpay",
    estCentsPerCall: 1,
    maxTokens: 16384,
    authCents: 100,
    heavyReasoningBurn: true,
  },
  {
    id: "~x-ai/grok-latest",
    label: "Grok Latest (Overpay · xAI)",
    provider: "Overpay · xAI",
    engine: "overpay",
    estCentsPerCall: 2,
    maxTokens: 4096,
    authCents: 100,
  },
  {
    id: "mistralai/mistral-large-2512",
    label: "Mistral Large (Overpay · Mistral)",
    provider: "Overpay · Mistral",
    engine: "overpay",
    estCentsPerCall: 2,
    maxTokens: 4096,
    authCents: 100,
  },
] as const;

export function getModelSpec(modelId: string): OverpayModelSpec {
  return (
    OVERPAY_MODELS.find((m) => m.id === modelId) ||
    OVERPAY_MODELS.find((m) => m.id === "~openai/gpt-luna-latest") ||
    OVERPAY_MODELS[0]
  );
}

// ---------------------------------------------------------------------------
// Lightweight Transient Cooldown (short 15s window so transient blips never ban live models)
// ---------------------------------------------------------------------------
const SHORT_COOLDOWN_MS = 15_000;
const healthGlobal = globalThis as unknown as {
  __zpayModelCooldowns?: Map<string, number>;
};

function getCooldownMap(): Map<string, number> {
  if (!healthGlobal.__zpayModelCooldowns) {
    healthGlobal.__zpayModelCooldowns = new Map<string, number>();
  }
  return healthGlobal.__zpayModelCooldowns;
}

export function isModelCoolingDown(modelId: string): boolean {
  const until = getCooldownMap().get(modelId);
  if (!until) return false;
  if (Date.now() >= until) {
    getCooldownMap().delete(modelId);
    return false;
  }
  return true;
}

export function markModelUnavailable(modelId: string, durationMs = SHORT_COOLDOWN_MS): void {
  getCooldownMap().set(modelId, Date.now() + durationMs);
}

export function markModelHealthy(modelId: string): void {
  getCooldownMap().delete(modelId);
}

// ---------------------------------------------------------------------------
// Shared Types
// ---------------------------------------------------------------------------
export interface OverpayCreditRow {
  id?: string;
  core?: boolean;
  balance_cents: number;
  currency?: string;
  label?: string;
  [key: string]: unknown;
}

export interface OverpayAllowanceAddress {
  coin: string;
  address: string;
  payment_uri: string;
  required_confirmations: number;
  balance_cents: number;
  created_at?: string;
}

export interface OverpayZcashLoadOrder {
  order_id?: string;
  id?: string;
  address: string;
  payment_uri?: string;
  amount_zec: string | number;
  amount_cents: number;
  status?: string;
  watched_until?: string;
  [key: string]: unknown;
}

export interface OverpaySpendSession {
  id: string;
  listing_id?: string;
  cap_cents?: number;
  remaining_cents?: number;
  status?: string;
  expires_at?: string;
}

export interface RecommendedProduct {
  title: string;
  asin: string;
  price?: string;
  rating?: string;
  imageUrl?: string;
  amazonUrl: string;
  overpayBuyUrl: string;
}

export interface AgentStepTrace {
  step: number;
  name: string;
  listingId: string;
  orderId: string;
  costCents: number;
  status: "completed" | "simulated";
}

export interface OverpayOrderResult {
  orderId: string;
  orderUrl?: string;
  fulfillmentStatus: string;
  output: string;
  model: string;
  usage: Record<string, unknown>;
  chargedCents: number;
  releasedCents: number | null;
  remainingBalanceCents: number | null;
  allowanceLeftCents: number | null;
  liveOverpay: boolean;
  products?: RecommendedProduct[];
  agentSteps?: AgentStepTrace[];
}

export class OverpayApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "OverpayApiError";
    this.status = status;
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Low-Level HTTP Client
// ---------------------------------------------------------------------------
function getBaseUrl(): string {
  return (process.env.OVERPAY_BASE_URL || "https://overpay.com").replace(/\/+$/, "");
}

function getApiKey(): string | null {
  const key = process.env.OVERPAY_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function isOverpayConfigured(): boolean {
  return getApiKey() !== null;
}

async function overpayRequest<T>(
  method: "GET" | "POST",
  path: string,
  body?: Record<string, unknown>,
  timeoutMs = 15_000
): Promise<T> {
  const token = getApiKey();
  if (!token) {
    throw new OverpayApiError(
      "OVERPAY_API_KEY is not configured. Add your Overpay developer key to .env.local.",
      401,
      "missing_api_key"
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(2500, timeoutMs));

  try {
    const res = await fetch(`${getBaseUrl()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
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
      const errObj =
        parsed.error && typeof parsed.error === "object"
          ? (parsed.error as Record<string, unknown>)
          : parsed;
      const code =
        typeof parsed.code === "string"
          ? parsed.code
          : typeof errObj.code === "string"
            ? errObj.code
            : undefined;
      const msg =
        (typeof parsed.error === "string" && parsed.error) ||
        (typeof errObj.message === "string" && errObj.message) ||
        (typeof parsed.message === "string" && parsed.message) ||
        `Overpay API error (${res.status})`;
      throw new OverpayApiError(msg, res.status, code);
    }

    return (parsed.data !== undefined ? parsed.data : parsed) as T;
  } catch (err) {
    if (err instanceof OverpayApiError) throw err;
    if (err instanceof Error && err.name === "AbortError") {
      throw new OverpayApiError("Overpay HTTP request timed out.", 504, "http_timeout");
    }
    throw new OverpayApiError(
      err instanceof Error ? err.message : "Network error contacting Overpay.",
      502,
      "network_error"
    );
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Merchant Credits, Allowance & Spend Sessions
// ---------------------------------------------------------------------------
export async function getMerchantCredits(): Promise<{
  coreBalanceCents: number;
  rows: OverpayCreditRow[];
}> {
  const rows = await overpayRequest<OverpayCreditRow[]>("GET", "/api/v1/merchant_credits");
  const list = Array.isArray(rows) ? rows : [];
  const coreBalanceCents = list
    .filter((row) => row.core !== false)
    .reduce((sum, row) => sum + (Number(row.balance_cents) || 0), 0);
  return { coreBalanceCents, rows: list };
}

export async function getAllowanceAddress(): Promise<OverpayAllowanceAddress> {
  return overpayRequest<OverpayAllowanceAddress>(
    "GET",
    "/api/v1/merchant_credits/allowance_address"
  );
}

export async function getCreditTransactions(): Promise<Record<string, unknown>[]> {
  const data = await overpayRequest<Record<string, unknown>[]>(
    "GET",
    "/api/v1/merchant_credits/transactions"
  );
  return Array.isArray(data) ? data : [];
}

export async function createZcashLoadOrder(amountCents: number): Promise<OverpayZcashLoadOrder> {
  const safeCents = Math.max(100, Math.round(amountCents));
  return overpayRequest<OverpayZcashLoadOrder>("POST", "/api/v1/merchant_credits/load/zcash", {
    amount_cents: safeCents,
  });
}

export async function createSpendSession(args: {
  listingId?: string;
  capCents: number;
  expiresInSeconds?: number;
}): Promise<OverpaySpendSession> {
  return overpayRequest<OverpaySpendSession>("POST", "/api/v1/spend_authorizations", {
    listing_id: args.listingId || OVERPAY_AI_INFERENCE_LISTING_ID,
    cap_cents: Math.min(10000, Math.max(25, Math.round(args.capCents))),
    expires_in_seconds: args.expiresInSeconds || 3600,
  });
}

export async function closeSpendSession(sessionId: string): Promise<Record<string, unknown>> {
  return overpayRequest<Record<string, unknown>>(
    "POST",
    `/api/v1/spend_authorizations/${encodeURIComponent(sessionId)}/close`
  );
}

export async function getOrder(orderId: string, timeoutMs = 10_000): Promise<Record<string, unknown>> {
  return overpayRequest<Record<string, unknown>>(
    "GET",
    `/api/v1/orders/${encodeURIComponent(orderId)}`,
    undefined,
    timeoutMs
  );
}

async function pollOrderWithBudget(
  orderId: string,
  budgetMs: number
): Promise<Record<string, unknown>> {
  const deadline = Date.now() + Math.max(5_000, budgetMs);
  let pollIdx = 0;

  while (Date.now() < deadline) {
    const remaining = deadline - Date.now();
    const order = await getOrder(orderId, Math.min(10_000, remaining));
    const status = String(order.fulfillment_status || order.status || "").toLowerCase();
    if (["delivered", "completed", "failed", "cancelled", "rejected"].includes(status)) {
      return order;
    }
    const waitMs = pollIdx < 3 ? 900 : pollIdx < 10 ? 1200 : 1500;
    pollIdx++;
    if (Date.now() + waitMs >= deadline) break;
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  throw new OverpayApiError(
    `Overpay order timed out after ${Math.round(budgetMs / 1000)}s.`,
    504,
    "order_timeout"
  );
}

// ---------------------------------------------------------------------------
// Single Clean Metered AI Inference Order (strictly time-bounded)
// ---------------------------------------------------------------------------
export async function executeOverpayInferenceOrder(args: {
  systemPrompt: string;
  messages: Array<{ role: "user" | "assistant"; content: string }>;
  model: string;
  maxTokens?: number;
  authorizationCents?: number;
  spendAuthorizationId?: string;
  sessionId?: string;
  timeoutMs?: number;
}): Promise<OverpayOrderResult> {
  const spec = getModelSpec(args.model);
  const effectiveMaxTokens = Math.max(
    512,
    Math.min(spec.maxTokens, args.maxTokens ?? spec.maxTokens)
  );
  const effectiveAuthCents = Math.min(
    500,
    Math.max(25, args.authorizationCents ?? spec.authCents)
  );
  const timeoutMs = Math.max(8_000, args.timeoutMs ?? 48_000);

  const buyerNoteObj: Record<string, unknown> = {
    model: args.model,
    messages: [{ role: "system", content: args.systemPrompt }, ...args.messages],
    max_tokens: effectiveMaxTokens,
  };

  const basePayload: Record<string, unknown> = {
    listing_id: OVERPAY_AI_INFERENCE_LISTING_ID,
    buyer_note: JSON.stringify(buyerNoteObj),
    pay: "merchant_credits",
  };

  let created: Record<string, unknown>;
  if (args.spendAuthorizationId) {
    try {
      created = await overpayRequest<Record<string, unknown>>(
        "POST",
        "/api/v1/orders",
        { ...basePayload, spend_authorization_id: args.spendAuthorizationId },
        Math.min(12_000, timeoutMs)
      );
    } catch (err) {
      if (
        err instanceof OverpayApiError &&
        (err.code === "authorization_exhausted" || err.status === 422 || err.status === 404)
      ) {
        created = await overpayRequest<Record<string, unknown>>(
          "POST",
          "/api/v1/orders",
          { ...basePayload, authorization_cents: effectiveAuthCents },
          Math.min(12_000, timeoutMs)
        );
      } else {
        throw err;
      }
    }
  } else {
    created = await overpayRequest<Record<string, unknown>>(
      "POST",
      "/api/v1/orders",
      { ...basePayload, authorization_cents: effectiveAuthCents },
      Math.min(12_000, timeoutMs)
    );
  }

  const orderId = String(created.id || created.order_id || "");
  if (!orderId) {
    throw new OverpayApiError("Overpay did not return an order ID.", 502, "missing_order_id");
  }

  const payment = (created.payment as Record<string, unknown> | undefined) || {};
  const finalOrder = await pollOrderWithBudget(orderId, timeoutMs);
  const fulfillmentStatus = String(finalOrder.fulfillment_status || "unknown").toLowerCase();

  if (fulfillmentStatus !== "delivered" && fulfillmentStatus !== "completed") {
    const rejection = finalOrder.rejection as Record<string, unknown> | undefined;
    const reasonCode =
      typeof rejection?.reason_code === "string" ? rejection.reason_code : fulfillmentStatus;
    const reasonMsg =
      typeof rejection?.message === "string"
        ? rejection.message
        : `Overpay order ended with status "${fulfillmentStatus}". Unused credits are refunded automatically.`;

    if (reasonCode === "upstream_unavailable") {
      markModelUnavailable(args.model);
    }
    throw new OverpayApiError(reasonMsg, 502, reasonCode);
  }

  let delivered: Record<string, unknown> = {};
  const rawContent = finalOrder.delivered_content;
  if (typeof rawContent === "string") {
    try {
      delivered = JSON.parse(rawContent) as Record<string, unknown>;
    } catch {
      delivered = { description: rawContent };
    }
  } else if (rawContent && typeof rawContent === "object") {
    delivered = rawContent as Record<string, unknown>;
  }

  if (delivered.error === true) {
    const reasonCode = String(delivered.reason_code || "inference_error");
    if (reasonCode === "upstream_unavailable") {
      markModelUnavailable(args.model);
    }
    throw new OverpayApiError(
      String(delivered.description || reasonCode),
      502,
      reasonCode
    );
  }

  markModelHealthy(args.model);

  const rawCharged =
    typeof delivered.charged_cents === "number"
      ? delivered.charged_cents
      : typeof finalOrder.captured_cents === "number"
        ? finalOrder.captured_cents
        : typeof finalOrder.settled_amount_cents === "number"
          ? finalOrder.settled_amount_cents
          : 0.5;

  const chargedCents = Number(rawCharged.toFixed(4));
  const releasedCents =
    typeof finalOrder.released_cents === "number"
      ? Number(finalOrder.released_cents.toFixed(4))
      : null;

  const finalPayment = (finalOrder.payment as Record<string, unknown> | undefined) || payment;
  const remainingBalanceCents =
    typeof finalPayment.balance_cents === "number" ? finalPayment.balance_cents : null;
  const allowanceLeftCents =
    typeof finalPayment.allowance_left_cents === "number"
      ? finalPayment.allowance_left_cents
      : null;

  return {
    orderId,
    orderUrl: typeof finalOrder.order_url === "string" ? finalOrder.order_url : undefined,
    fulfillmentStatus,
    output: String(delivered.description || "").trim(),
    model: String(delivered.model || args.model),
    usage: (delivered.usage as Record<string, unknown>) || {},
    chargedCents,
    releasedCents,
    remainingBalanceCents,
    allowanceLeftCents,
    liveOverpay: true,
    agentSteps: [
      {
        step: 1,
        name: `Overpay AI (${String(delivered.model || args.model)})`,
        listingId: OVERPAY_AI_INFERENCE_LISTING_ID,
        orderId,
        costCents: chargedCents,
        status: "completed",
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Amazon Product Search & Official ZEC Checkout Link Helpers
// ---------------------------------------------------------------------------
export function buildOverpayAmazonUrl(
  asinOrUrl: string,
  quantity = 1
): {
  asin: string;
  amazonUrl: string;
  overpayBuyUrl: string;
} {
  const trimmed = asinOrUrl.trim();
  const asinMatch =
    trimmed.match(/\/dp\/([A-Z0-9]{10})/i) || trimmed.match(/^([A-Z0-9]{10})$/i);
  const asin = asinMatch ? asinMatch[1].toUpperCase() : "";
  const amazonUrl = asin
    ? `https://www.amazon.com/dp/${asin}`
    : trimmed.startsWith("http")
      ? trimmed
      : `https://www.amazon.com/s?k=${encodeURIComponent(trimmed)}`;
  const overpayBuyUrl = `https://overpay.com/?link=${encodeURIComponent(amazonUrl)}&quantity=${Math.max(1, quantity)}&via=agent`;
  return { asin, amazonUrl, overpayBuyUrl };
}

export function extractMaxBudgetUsd(userPrompt: string): number | null {
  const m =
    userPrompt.match(/(?:under|below|max|budget|до|меньше|дешевле)\s*\$?\s*(\d{2,5})/i) ||
    userPrompt.match(/\$\s*(\d{2,5})\b/) ||
    userPrompt.match(/(\d{2,5})\s*(?:dollars|usd|bucks|доллар\w*)/i);
  if (!m) return null;
  const val = Number(m[1]);
  return Number.isFinite(val) && val >= 5 && val <= 20000 ? val : null;
}

export function extractSearchQuery(userPrompt: string): string {
  const noUrls = userPrompt.replace(/https?:\/\/\S+/g, " ");
  const ruToEn: Array<[RegExp, string]> = [
    [/наушник|құлаққап/i, "headphones"],
    [/клавиатур|пернетақта/i, "keyboard"],
    [/мышк|мышь|тінтуір/i, "mouse"],
    [/ноутбук|макбук/i, "laptop"],
    [/монитор/i, "monitor"],
    [/микрофон/i, "microphone"],
    [/веб.?камер|камера/i, "camera"],
    [/часы|смарт.?час|сағат/i, "watch"],
    [/кошел|әмиян|аппаратн.*ключ/i, "hardware wallet"],
    [/зарядк|пауэрбанк|powerbank/i, "charger"],
    [/телефон|смартфон|айфон/i, "phone"],
    [/колонк|динамик/i, "speaker"],
    [/рюкзак|сумк/i, "backpack"],
    [/очки/i, "glasses"],
    [/кофе/i, "coffee"],
  ];

  const strippedEn = noUrls
    .replace(/[«»"'`?!.,;:()$]/g, " ")
    .replace(
      /\b(find|search|show|give|recommend|compare|suggest|buy|get|me|some|the|best|top|good|great|cheap|affordable|nice|for|sale|budget|under|below|over|around|dollars|dollar|usd|bucks|amazon|overpay|zec|zcash|with|please|can|you|i|want|need|looking|to|a|an|of|in|on|under\d+)\b/gi,
      " "
    )
    .replace(/\b\d+\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (/[^\x00-\x7F]/.test(strippedEn)) {
    const latinTokens = strippedEn.match(/[A-Za-z][A-Za-z0-9\-+.#]*/g) || [];
    const usefulLatin = latinTokens.filter(
      (tok) => tok.length >= 2 && !/^(ai|zec|usd|ru|kz|en)$/i.test(tok)
    );
    if (usefulLatin.length >= 1) {
      return usefulLatin.join(" ").slice(0, 56).trim();
    }
    for (const [rx, en] of ruToEn) {
      if (rx.test(noUrls)) return en;
    }
  }

  return (strippedEn || noUrls.replace(/[«»"'`?!.,;:()]/g, " ").replace(/\s+/g, " ").trim())
    .slice(0, 56)
    .trim();
}

/**
 * Queries Overpay's official live agentic Shop catalog (`https://overpay.com/listings.md?q=...`)
 * containing 800+ real Amazon products bought and shipped by Overpay for shielded ZEC.
 */
export async function searchOverpayShopCatalog(
  rawQuery: string,
  maxBudgetUsd: number | null = null
): Promise<{ products: RecommendedProduct[]; totalMatches: number; matchedQuery: string }> {
  const fetchListings = async (
    q: string
  ): Promise<{
    items: Array<RecommendedProduct & { priceNum: number | null; desc: string; titleScore: number }>;
    total: number;
  }> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6500);
    try {
      const res = await fetch(`https://overpay.com/listings.md?q=${encodeURIComponent(q)}`, {
        headers: {
          Accept: "text/markdown, text/plain",
          "User-Agent": "ZPayAI/1.0 (https://zpay-ai.vercel.app)",
        },
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return { items: [], total: 0 };
      const md = await res.text();
      const totalMatch = md.match(/Results for "[^"]*":\s*(\d+)\s*items/i);
      const total = totalMatch ? Number(totalMatch[1]) : 0;

      const blocks = md.split(/\n## /).slice(1);
      const qTokens = q
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 3)
        .map((w) => w.replace(/s$/, ""));
      const items: Array<
        RecommendedProduct & { priceNum: number | null; desc: string; titleScore: number }
      > = [];
      for (const block of blocks) {
        const lines = block.split(/\r?\n/);
        const title = (lines[0] || "").trim();
        if (!title) continue;
        const priceLine = block.match(/-\s*Price:\s*\$(\d+(?:,\d+)*(?:\.\d{1,2})?)/i);
        const priceNum = priceLine ? Number(priceLine[1].replace(/,/g, "")) : null;
        // Skip $1-$5 promo/raffle integer entries without decimals (not real retail Amazon prices)
        if (priceNum !== null && priceNum <= 5 && !/\.\d{2}/.test(priceLine?.[1] || "")) {
          continue;
        }
        const pageMatch = block.match(/-\s*Page:\s*(https:\/\/overpay\.com\/specials\/[^\s)]+)/i);
        const slugMatch = block.match(/-\s*Item slug:\s*`([^`]+)`/i);
        const pageUrl = pageMatch?.[1]?.trim();
        const slug = slugMatch?.[1]?.trim() || "";
        if (!pageUrl) continue;

        const asinMatch = slug.match(/-(b0[a-z0-9]{8})$/i);
        const asin = asinMatch ? asinMatch[1].toUpperCase() : slug.slice(-10).toUpperCase();
        const amazonUrl = asinMatch
          ? `https://www.amazon.com/dp/${asin}`
          : pageUrl;
        const desc = (lines[2] || "").trim().slice(0, 140);
        const catLine = (block.match(/-\s*From Amazon,[^\n]+/i)?.[0] || "").toLowerCase();
        const titleLow = title.toLowerCase();
        const titleScore = qTokens.reduce(
          (acc, tok) => acc + (titleLow.includes(tok) ? 3 : catLine.includes(tok) ? 2 : 0),
          0
        );

        items.push({
          title,
          asin,
          price: priceNum !== null ? `$${priceNum.toFixed(2)}` : undefined,
          priceNum,
          desc,
          titleScore,
          amazonUrl,
          overpayBuyUrl: pageUrl,
        });
      }
      // Keep items whose title or category actually matches the searched product (drops false positives like Roku for "headphones")
      const strictlyRelevant = items.filter((it) => it.titleScore > 0);
      const finalItems = strictlyRelevant.length >= 2 ? strictlyRelevant : items;
      return { items: finalItems, total };
    } catch {
      clearTimeout(timer);
      return { items: [], total: 0 };
    }
  };

  const cleaned = rawQuery.trim();
  const words = cleaned.split(/\s+/).filter((w) => w.length >= 3);
  const queriesToTry = [cleaned];
  if (words.length >= 2) {
    queriesToTry.push(words[words.length - 1]); // e.g. "wireless headphones" -> "headphones"
    if (words[0] !== words[words.length - 1]) queriesToTry.push(words[0]);
  }

  let bestItems: Array<
    RecommendedProduct & { priceNum: number | null; desc: string; titleScore: number }
  > = [];
  let totalMatches = 0;
  let matchedQuery = cleaned;

  for (const q of queriesToTry) {
    const res = await fetchListings(q);
    if (res.items.length > bestItems.length) {
      bestItems = res.items;
      totalMatches = res.total || res.items.length;
      matchedQuery = q;
    }
    if (bestItems.length >= 4) break;
  }

  if (maxBudgetUsd !== null && bestItems.length > 0) {
    const underBudget = bestItems
      .filter((p) => p.priceNum !== null && p.priceNum <= maxBudgetUsd * 1.15)
      .sort((a, b) => b.titleScore - a.titleScore || (a.priceNum ?? 99999) - (b.priceNum ?? 99999));
    const overBudget = bestItems
      .filter((p) => p.priceNum === null || p.priceNum > maxBudgetUsd * 1.15)
      .sort((a, b) => b.titleScore - a.titleScore || (a.priceNum ?? 99999) - (b.priceNum ?? 99999));
    bestItems = [...underBudget, ...overBudget];
  } else {
    bestItems.sort((a, b) => b.titleScore - a.titleScore);
  }

  const products: RecommendedProduct[] = bestItems
    .slice(0, 6)
    .map(({ priceNum: _p, desc: _d, titleScore: _ts, ...rest }) => {
      void _p;
      void _d;
      void _ts;
      return rest;
    });

  return { products, totalMatches, matchedQuery };
}

export function parseAmazonSearchProducts(rawOutput: unknown): RecommendedProduct[] {
  const products: RecommendedProduct[] = [];
  const seenAsins = new Set<string>();

  const pushProduct = (item: Record<string, unknown>) => {
    const rawAsin =
      typeof item.asin === "string" && item.asin.trim()
        ? item.asin.trim()
        : typeof item.url === "string"
          ? item.url
          : typeof item.link === "string"
            ? item.link
            : "";
    if (!rawAsin) return;
    const { asin, amazonUrl, overpayBuyUrl } = buildOverpayAmazonUrl(rawAsin);
    if (!asin || seenAsins.has(asin)) return;
    seenAsins.add(asin);

    const title = String(item.title || item.name || `Amazon Product (${asin})`).trim();
    const rawPrice = item.price ?? item.price_usd ?? item.formatted_price;
    const price =
      typeof rawPrice === "number"
        ? `$${rawPrice.toFixed(2)}`
        : typeof rawPrice === "string" && rawPrice.trim()
          ? rawPrice.trim()
          : undefined;
    const rawRating = item.rating ?? item.stars;
    const rating =
      rawRating !== undefined && rawRating !== null && String(rawRating).trim()
        ? String(rawRating).trim()
        : undefined;
    const rawImage = item.image_url ?? item.image ?? item.thumbnail;
    const imageUrl =
      typeof rawImage === "string" && /^https?:\/\//i.test(rawImage) ? rawImage : undefined;

    products.push({ title, asin, price, rating, imageUrl, amazonUrl, overpayBuyUrl });
  };

  let parsed: unknown = rawOutput;
  if (typeof rawOutput === "string") {
    const trimmed = rawOutput.trim();
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
      try {
        parsed = JSON.parse(trimmed);
      } catch {
        parsed = rawOutput;
      }
    }
  }

  if (Array.isArray(parsed)) {
    for (const el of parsed) {
      if (el && typeof el === "object") pushProduct(el as Record<string, unknown>);
    }
  } else if (parsed && typeof parsed === "object") {
    const obj = parsed as Record<string, unknown>;
    const listCandidate =
      (Array.isArray(obj.products) && obj.products) ||
      (Array.isArray(obj.results) && obj.results) ||
      (Array.isArray(obj.items) && obj.items) ||
      (Array.isArray(obj.data) && obj.data);
    if (listCandidate) {
      for (const el of listCandidate) {
        if (el && typeof el === "object") pushProduct(el as Record<string, unknown>);
      }
    }
  }

  if (products.length === 0 && typeof rawOutput === "string") {
    const lines = rawOutput.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const match =
        line.match(/amazon\.com\/dp\/([A-Z0-9]{10})/i) ||
        line.match(/\bASIN[:\s]+([A-Z0-9]{10})\b/i);
      if (match) {
        const asin = match[1].toUpperCase();
        const ctx = [lines[i - 2] || "", lines[i - 1] || "", line, lines[i + 1] || ""].join(" ");
        const priceMatch = ctx.match(/\$\d[\d,]*(?:\.\d{2})?/);
        const titleCandidate =
          (lines[i - 1] && !lines[i - 1].includes("http") ? lines[i - 1] : line)
            .replace(/^\s*\d+[.)]\s*/, "")
            .replace(/https?:\/\/\S+/g, "")
            .trim() || `Amazon Item ${asin}`;
        pushProduct({
          title: titleCandidate.slice(0, 120),
          asin,
          price: priceMatch ? priceMatch[0] : undefined,
        });
      }
    }
  }

  return products.slice(0, 6);
}

export async function runOverpayAmazonSearch(
  query: string,
  timeoutMs = 15_000
): Promise<OverpayOrderResult> {
  const created = await overpayRequest<Record<string, unknown>>(
    "POST",
    "/api/v1/orders",
    {
      listing_id: OVERPAY_AMAZON_SEARCH_LISTING_ID,
      buyer_note: JSON.stringify({ query: query.trim(), output_format: "json" }),
      pay: "merchant_credits",
    },
    Math.min(10_000, timeoutMs)
  );
  const orderId = String(created.id || created.order_id || "");
  if (!orderId) {
    throw new OverpayApiError("Overpay did not return an order ID for Amazon Search.", 502);
  }

  const finalOrder = await pollOrderWithBudget(orderId, timeoutMs);
  const fulfillmentStatus = String(finalOrder.fulfillment_status || "unknown").toLowerCase();
  if (fulfillmentStatus !== "delivered" && fulfillmentStatus !== "completed") {
    throw new OverpayApiError(`Amazon search order status: ${fulfillmentStatus}`, 502);
  }

  const rawContent = finalOrder.delivered_content;
  const output =
    typeof rawContent === "string" ? rawContent : JSON.stringify(rawContent, null, 2);
  const products = parseAmazonSearchProducts(rawContent);
  const payment = (finalOrder.payment as Record<string, unknown> | undefined) || {};

  return {
    orderId,
    orderUrl: typeof finalOrder.order_url === "string" ? finalOrder.order_url : undefined,
    fulfillmentStatus,
    output,
    model: "overpay/amazon-product-search",
    usage: { fixed_price_cents: 3, products_found: products.length },
    chargedCents: 3,
    releasedCents: 0,
    remainingBalanceCents:
      typeof payment.balance_cents === "number" ? payment.balance_cents : null,
    allowanceLeftCents:
      typeof payment.allowance_left_cents === "number" ? payment.allowance_left_cents : null,
    liveOverpay: true,
    products,
    agentSteps: [
      {
        step: 1,
        name: "Overpay Amazon Search",
        listingId: OVERPAY_AMAZON_SEARCH_LISTING_ID,
        orderId,
        costCents: 3,
        status: "completed",
      },
    ],
  };
}
