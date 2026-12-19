export interface ZecPriceQuote {
  zecUsd: number;
  usdKzt: number;
  zecKzt: number;
  source: "coingecko_live" | "fallback_reference";
  fetchedAt: string;
}

const FALLBACK_ZEC_USD = 42.0;
const FALLBACK_USD_KZT = 510.0;
const CACHE_TTL_MS = 5 * 60 * 1000;

let cachedQuote: { quote: ZecPriceQuote; expiresAt: number } | null = null;
let lastLiveQuote: ZecPriceQuote | null = null;

/**
 * Fetches live informational ZEC/USD and USD/KZT reference rates with graceful fallback.
 * NOTE (Kazakhstan Compliance): Displaying KZT equivalents is purely informational and
 * does NOT constitute fiat KZT settlement.
 */
export async function getZecPriceQuote(): Promise<ZecPriceQuote> {
  const now = Date.now();
  if (cachedQuote && cachedQuote.expiresAt > now) {
    return cachedQuote.quote;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(
      "https://api.coingecko.com/api/v3/simple/price?ids=zcash&vs_currencies=usd,kzt",
      {
        signal: controller.signal,
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );
    clearTimeout(timeout);

    if (res.ok) {
      const json = (await res.json()) as { zcash?: { usd?: number; kzt?: number } };
      const zecUsd = json?.zcash?.usd;
      const zecKzt = json?.zcash?.kzt;
      if (typeof zecUsd === "number" && zecUsd > 0) {
        const computedZecKzt =
          typeof zecKzt === "number" && zecKzt > 0 ? zecKzt : zecUsd * FALLBACK_USD_KZT;
        const quote: ZecPriceQuote = {
          zecUsd: Number(zecUsd.toFixed(2)),
          usdKzt: Number((computedZecKzt / zecUsd).toFixed(2)),
          zecKzt: Number(computedZecKzt.toFixed(2)),
          source: "coingecko_live",
          fetchedAt: new Date().toISOString(),
        };
        cachedQuote = { quote, expiresAt: now + CACHE_TTL_MS };
        lastLiveQuote = quote;
        return quote;
      }
    }
  } catch {
    // Fall back silently to last known live quote or reference rates if offline/rate-limited
  }

  if (lastLiveQuote) {
    cachedQuote = { quote: lastLiveQuote, expiresAt: now + 60_000 };
    return lastLiveQuote;
  }

  const fallback: ZecPriceQuote = {
    zecUsd: FALLBACK_ZEC_USD,
    usdKzt: FALLBACK_USD_KZT,
    zecKzt: Number((FALLBACK_ZEC_USD * FALLBACK_USD_KZT).toFixed(2)),
    source: "fallback_reference",
    fetchedAt: new Date().toISOString(),
  };
  cachedQuote = { quote: fallback, expiresAt: now + 60_000 };
  return fallback;
}

export function usdCentsToZec(cents: number, zecUsd: number): string {
  if (zecUsd <= 0) return "0.00010000";
  const zec = cents / 100 / zecUsd;
  return Math.max(0.00001, zec).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
}

export function usdCentsToKzt(cents: number, usdKzt: number): number {
  return Math.round((cents / 100) * usdKzt);
}
