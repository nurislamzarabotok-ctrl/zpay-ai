import { NextRequest } from "next/server";
import { OVERPAY_MODELS } from "@/lib/overpay/client";

export interface ChatTurnMessage {
  role: "user" | "assistant";
  content: string;
}

export const MAX_CHAT_TURNS = 50;
export const MAX_MESSAGE_CHARS = 32000;
export const MAX_ASSISTANT_HISTORY_CHARS = 28000;
export const MAX_OLDER_ASSISTANT_CHARS = 2400;
export const MAX_TOTAL_CONVERSATION_CHARS = 100000;

/**
 * Standard zero-cache headers for all private API responses so CDNs, proxies,
 * and browsers never retain private prompts, invoices, or AI answers.
 */
export function noStoreHeaders(): Record<string, string> {
  return {
    "Cache-Control": "no-store, no-cache, must-revalidate, private",
    Pragma: "no-cache",
    Expires: "0",
    "X-Robots-Tag": "noindex, nofollow",
  };
}

/**
 * Validates that a requested AI model belongs strictly to the whitelisted Overpay catalog.
 */
export function isAllowedModel(modelId: unknown): modelId is string {
  if (typeof modelId !== "string") return false;
  const trimmed = modelId.trim();
  return OVERPAY_MODELS.some((m) => m.id === trimmed);
}

/**
 * Sanitizes and bounds client-provided ephemeral conversation history.
 * Rejects invalid roles, empty histories, or oversized payloads.
 */
export function sanitizeConversation(raw: unknown): ChatTurnMessage[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error("Conversation must contain at least one message.");
  }

  const trimmedSlice = raw.slice(-MAX_CHAT_TURNS);
  const normalized: ChatTurnMessage[] = [];

  for (const item of trimmedSlice) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const role = rec.role === "assistant" ? "assistant" : rec.role === "user" ? "user" : null;
    if (!role) continue;
    const content = typeof rec.content === "string" ? rec.content.trim() : "";
    if (!content) continue;
    if (role === "user" && content.length > MAX_MESSAGE_CHARS) {
      throw new Error(`Message exceeds maximum length of ${MAX_MESSAGE_CHARS} characters.`);
    }
    normalized.push({ role, content });
  }

  if (normalized.length === 0 || normalized[normalized.length - 1].role !== "user") {
    throw new Error("The latest message must be a non-empty user prompt.");
  }

  // Find the index of the MOST RECENT assistant message so its full generated code/HTML stays intact,
  // while older outdated code generations are compacted cleanly so multi-turn chats NEVER crash!
  let lastAssistantIdx = -1;
  for (let i = normalized.length - 1; i >= 0; i--) {
    if (normalized[i].role === "assistant") {
      lastAssistantIdx = i;
      break;
    }
  }

  // Sliding-window pack from newest -> oldest within MAX_TOTAL_CONVERSATION_CHARS
  const keptReversed: ChatTurnMessage[] = [];
  let totalChars = 0;

  for (let i = normalized.length - 1; i >= 0; i--) {
    const turn = normalized[i];
    let content = turn.content;
    if (turn.role === "assistant") {
      const cap = i === lastAssistantIdx ? MAX_ASSISTANT_HISTORY_CHARS : MAX_OLDER_ASSISTANT_CHARS;
      if (content.length > cap) {
        content = `${content.slice(0, cap)}\n...[earlier draft compacted]`;
      }
    }

    const isLatestUser = i === normalized.length - 1;
    if (!isLatestUser && totalChars + content.length > MAX_TOTAL_CONVERSATION_CHARS) {
      break;
    }
    totalChars += content.length;
    keptReversed.push({ role: turn.role, content });
  }

  return keptReversed.reverse();
}

/**
 * Validates external URLs strictly against safe protocols to prevent javascript: or data: injection.
 */
export function isSafeHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Blocks localhost, RFC1918 private subnets, link-local / cloud metadata IPs,
 * IPv6 loopback/ULA ranges, and non-public hosts to prevent SSRF in the Private Browser.
 */
export function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !h ||
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h === "::" ||
    /^fe80:/i.test(h) ||
    /^fc|^fd/i.test(h) ||
    /^::ffff:(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(h) ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
    /^\d+$/.test(h) // blocks decimal IP tricks like 2130706433
  ) {
    return true;
  }
  return false;
}

export function parseSafePublicHttpsUrl(rawUrl: string): URL | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password) return null;
    if (isPrivateOrBlockedHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isSafeZcashUri(rawUri: string): boolean {
  const trimmed = rawUri.trim();
  return /^zcash:[a-zA-Z0-9]+(\?[a-zA-Z0-9=&._%+\-]*)?$/.test(trimmed);
}

/**
 * Redacts potential Bearer tokens or secret-looking strings from any error message before returning to clients.
 */
export function sanitizeErrorMessage(err: unknown, fallback = "Request failed."): string {
  const raw = err instanceof Error ? err.message : typeof err === "string" ? err : fallback;
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._\-]+/gi, "Bearer [REDACTED]")
    .replace(/AIza[0-9A-Za-z_\-]{20,}/g, "[REDACTED_KEY]")
    .replace(/(sk-or-v1|ovp|sk|pk|key)_[A-Za-z0-9_\-]{8,}/gi, "[REDACTED_KEY]")
    .replace(/sk-or-v1-[A-Za-z0-9_\-]{12,}/gi, "[REDACTED_KEY]")
    .slice(0, 300);
}

/**
 * Lightweight in-memory sliding-window rate limiter to protect Overpay credits
 * from automated abuse on public deployments without persisting IPs to disk.
 */
interface Bucket {
  timestamps: number[];
}

const rateLimitGlobal = globalThis as unknown as {
  __zpayRateBuckets?: Map<string, Bucket>;
};

function getBuckets(): Map<string, Bucket> {
  if (!rateLimitGlobal.__zpayRateBuckets) {
    rateLimitGlobal.__zpayRateBuckets = new Map<string, Bucket>();
  }
  return rateLimitGlobal.__zpayRateBuckets;
}

export function checkRateLimit(args: {
  key: string;
  limit: number;
  windowMs: number;
  nowMs?: number;
}): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = args.nowMs ?? Date.now();
  const buckets = getBuckets();
  // Cap map size to avoid unbounded memory growth
  if (buckets.size > 500) {
    buckets.clear();
  }
  const existing = buckets.get(args.key) || { timestamps: [] };
  const cutoff = now - args.windowMs;
  const fresh = existing.timestamps.filter((t) => t > cutoff);

  if (fresh.length >= args.limit) {
    const oldest = fresh[0];
    const retryAfterSeconds = Math.max(1, Math.ceil((oldest + args.windowMs - now) / 1000));
    buckets.set(args.key, { timestamps: fresh });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  fresh.push(now);
  buckets.set(args.key, { timestamps: fresh });
  return {
    allowed: true,
    remaining: Math.max(0, args.limit - fresh.length),
    retryAfterSeconds: 0,
  };
}

export function getClientRateKey(req: NextRequest, scope: string): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const client = forwarded || realIp || "local";
  return `${scope}:${client}`;
}
