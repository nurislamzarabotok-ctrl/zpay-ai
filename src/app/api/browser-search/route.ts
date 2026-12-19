import { NextRequest, NextResponse } from "next/server";
import { runPrivateWebSearch } from "@/lib/browser/search";
import {
  checkRateLimit,
  getClientRateKey,
  noStoreHeaders,
  sanitizeErrorMessage,
} from "@/lib/security/guard";

export const dynamic = "force-dynamic";

/**
 * Zero-tracking server-side Private Search proxy for the built-in Right Browser & Web Research Plugin.
 */
export async function GET(req: NextRequest) {
  const headers = noStoreHeaders();
  const rl = checkRateLimit({
    key: getClientRateKey(req, "browser_search"),
    limit: 30,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }

  const q = (req.nextUrl.searchParams.get("q") || "").trim().slice(0, 220);
  const engine = (req.nextUrl.searchParams.get("engine") || "duckduckgo").toLowerCase();
  const lang = (req.nextUrl.searchParams.get("lang") || "en").toLowerCase();

  if (!q) {
    return NextResponse.json({ error: "Enter a search query." }, { status: 400, headers });
  }

  try {
    const out = await runPrivateWebSearch(q, engine, lang);
    return NextResponse.json(
      {
        query: q,
        engine: out.engine,
        results: out.results,
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Private search failed.") },
      { status: 502, headers }
    );
  }
}
