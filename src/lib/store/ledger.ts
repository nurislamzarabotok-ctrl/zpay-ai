import crypto from "node:crypto";

export interface AnonymousInvoiceRecord {
  invoiceId: string;
  serviceId: string;
  serviceTitle: string;
  network: "testnet" | "mainnet";
  paymentMode: "testnet_sandbox" | "overpay_zec_load";
  status: "awaiting_payment" | "paid_ready" | "fulfilled";
  priceUsdCents: number;
  quotedZec: string;
  zip321Uri: string;
  memoText: string;
  overpayLoadOrderId?: string;
  overpayInferenceOrderId?: string;
  overpayCostCents?: number;
  createdAt: string;
  fulfilledAt?: string;
}

export interface SelfFundingEconomics {
  totalInvoicesCreated: number;
  totalOrdersFulfilled: number;
  grossRevenueCents: number;
  totalInferenceCostCents: number;
  netSurplusCents: number;
  avgMarginPercent: number;
  estimatedSelfFundedFutureCalls: number;
  recentOrders: Array<{
    invoiceId: string;
    serviceTitle: string;
    paymentMode: "testnet_sandbox" | "overpay_zec_load";
    priceUsdCents: number;
    overpayCostCents: number;
    netSurplusCents: number;
    fulfilledAt: string;
  }>;
}

/**
 * Ephemeral in-memory ledger storing ONLY anonymous invoice metadata and cost telemetry.
 * STRICT PRIVACY GUARANTEE: User prompts, AI responses, IPs, emails, and wallets are NEVER persisted here.
 */
const globalStore = globalThis as unknown as {
  __zpayInvoices?: Map<string, AnonymousInvoiceRecord>;
};

function getInvoiceMap(): Map<string, AnonymousInvoiceRecord> {
  if (!globalStore.__zpayInvoices) {
    globalStore.__zpayInvoices = new Map<string, AnonymousInvoiceRecord>();
  }
  return globalStore.__zpayInvoices;
}

export function saveInvoice(record: AnonymousInvoiceRecord): void {
  const map = getInvoiceMap();
  // Cap memory to 250 most recent anonymous records
  if (map.size >= 250) {
    const oldestKey = map.keys().next().value;
    if (oldestKey) map.delete(oldestKey);
  }
  map.set(record.invoiceId, record);
}

export function getInvoice(invoiceId: string): AnonymousInvoiceRecord | undefined {
  return getInvoiceMap().get(invoiceId);
}

export function updateInvoice(
  invoiceId: string,
  patch: Partial<AnonymousInvoiceRecord>
): AnonymousInvoiceRecord | undefined {
  const existing = getInvoiceMap().get(invoiceId);
  if (!existing) return undefined;
  const updated = { ...existing, ...patch };
  getInvoiceMap().set(invoiceId, updated);
  return updated;
}

/**
 * Stateless HMAC-SHA256 invoice token so /api/invoices, /api/invoices/[id]/confirm,
 * and /api/chat work seamlessly across cold serverless lambdas (e.g. Vercel) with zero database.
 */
function getSigningKey(): Buffer {
  const seed = process.env.OVERPAY_API_KEY?.trim() || "zpayai-ephemeral-sandbox-signing-key";
  return crypto.createHash("sha256").update(`zpayai:invoice:v1:${seed}`).digest();
}

export function signInvoiceToken(record: AnonymousInvoiceRecord): string {
  const payload = Buffer.from(JSON.stringify(record), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyInvoiceToken(
  token: unknown,
  expectedInvoiceId?: string
): AnonymousInvoiceRecord | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningKey())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as AnonymousInvoiceRecord;
    if (!parsed?.invoiceId) return null;
    if (expectedInvoiceId && parsed.invoiceId !== expectedInvoiceId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function computeSelfFundingEconomics(): SelfFundingEconomics {
  const all = Array.from(getInvoiceMap().values());
  const fulfilled = all.filter((inv) => inv.status === "fulfilled");

  const grossRevenueCents = fulfilled.reduce((sum, inv) => sum + inv.priceUsdCents, 0);
  const totalInferenceCostCents = fulfilled.reduce(
    (sum, inv) => sum + (inv.overpayCostCents ?? 0),
    0
  );
  const netSurplusCents = Math.max(0, grossRevenueCents - totalInferenceCostCents);
  const avgMarginPercent =
    grossRevenueCents > 0
      ? Number(((netSurplusCents / grossRevenueCents) * 100).toFixed(1))
      : 94.0;
  const avgCostPerCall =
    fulfilled.length > 0 && totalInferenceCostCents > 0
      ? totalInferenceCostCents / fulfilled.length
      : 2;
  const estimatedSelfFundedFutureCalls = Math.floor(netSurplusCents / Math.max(0.5, avgCostPerCall));

  const recentOrders = fulfilled
    .slice(-8)
    .reverse()
    .map((inv) => ({
      invoiceId: inv.invoiceId,
      serviceTitle: inv.serviceTitle,
      paymentMode: inv.paymentMode,
      priceUsdCents: inv.priceUsdCents,
      overpayCostCents: inv.overpayCostCents ?? 0,
      netSurplusCents: Math.max(0, inv.priceUsdCents - (inv.overpayCostCents ?? 0)),
      fulfilledAt: inv.fulfilledAt || inv.createdAt,
    }));

  return {
    totalInvoicesCreated: all.length,
    totalOrdersFulfilled: fulfilled.length,
    grossRevenueCents,
    totalInferenceCostCents: Number(totalInferenceCostCents.toFixed(2)),
    netSurplusCents: Number(netSurplusCents.toFixed(2)),
    avgMarginPercent,
    estimatedSelfFundedFutureCalls,
    recentOrders,
  };
}
