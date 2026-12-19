import { NextRequest, NextResponse } from "next/server";
import {
  closeSpendSession,
  createSpendSession,
  isOverpayConfigured,
  OverpayApiError,
} from "@/lib/overpay/client";
import { checkRateLimit, getClientRateKey, noStoreHeaders, sanitizeErrorMessage } from "@/lib/security/guard";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const headers = noStoreHeaders();
  const rl = checkRateLimit({
    key: getClientRateKey(req, "spend_sessions"),
    limit: 20,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }
  if (!isOverpayConfigured()) {
    return NextResponse.json(
      { error: "OVERPAY_API_KEY is not configured. Add your key in .env.local to manage live Spend Sessions." },
      { status: 400, headers }
    );
  }

  try {
    const body = (await req.json()) as {
      action?: "open" | "close";
      capCents?: number;
      expiresInSeconds?: number;
      sessionId?: string;
    };

    if (body.action === "close") {
      if (!body.sessionId) {
        return NextResponse.json({ error: "sessionId is required to close a spend session." }, { status: 400, headers });
      }
      const closed = await closeSpendSession(body.sessionId);
      return NextResponse.json({ closed: true, data: closed }, { headers });
    }

    // Hard server safety cap of $5.00 per spend session on public deployments
    const safeCap = Math.min(500, Math.max(10, Number(body.capCents) || 100));
    const session = await createSpendSession({
      capCents: safeCap,
      expiresInSeconds: Number(body.expiresInSeconds) || 3600,
    });
    return NextResponse.json({ session }, { headers });
  } catch (err) {
    if (err instanceof OverpayApiError) {
      return NextResponse.json({ error: sanitizeErrorMessage(err), code: err.code }, { status: err.status, headers });
    }
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Spend session operation failed.") },
      { status: 500, headers }
    );
  }
}
