import { NextRequest, NextResponse } from "next/server";
import { orchestratePrivateChat, ReasoningLevel } from "@/lib/ai/orchestrator";
import { OverpayApiError } from "@/lib/overpay/client";
import {
  checkRateLimit,
  getClientRateKey,
  isAllowedModel,
  noStoreHeaders,
  sanitizeConversation,
  sanitizeErrorMessage,
} from "@/lib/security/guard";
import {
  computeSelfFundingEconomics,
  getInvoice,
  saveInvoice,
  updateInvoice,
  verifyInvoiceToken,
} from "@/lib/store/ledger";
import { createSelectiveDisclosureReceipt } from "@/lib/zcash/zip321";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: NextRequest) {
  const headers = noStoreHeaders();

  const rl = checkRateLimit({
    key: getClientRateKey(req, "chat"),
    limit: 50,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error: `Rate limit reached to protect credits. Please retry in ${rl.retryAfterSeconds}s.`,
      },
      { status: 429, headers }
    );
  }

  try {
    const body = (await req.json()) as {
      invoiceId?: string;
      sessionToken?: string;
      messages?: unknown;
      model?: unknown;
      mode?: string;
      locale?: string;
      reasoningLevel?: ReasoningLevel;
      attachments?: Array<{ name: string; content: string }>;
      useAmazonSearch?: boolean;
      useWebSearch?: boolean;
      useFileGenerator?: boolean;
      spendAuthorizationId?: string;
      byok?: { geminiKey?: string; openrouterKey?: string };
    };

    const invoiceId = body.invoiceId?.trim();
    if (!invoiceId) {
      return NextResponse.json(
        { error: "Unlock a Zcash chat session first before sending messages." },
        { status: 402, headers }
      );
    }

    let invoice = getInvoice(invoiceId);
    if (!invoice && body.sessionToken) {
      const verified = verifyInvoiceToken(body.sessionToken, invoiceId);
      if (verified) {
        saveInvoice(verified);
        invoice = verified;
      }
    }
    if (!invoice || invoice.status === "awaiting_payment") {
      return NextResponse.json(
        { error: "Zcash session payment has not been confirmed yet." },
        { status: 402, headers }
      );
    }

    const messages = sanitizeConversation(body.messages);
    const requestedModel = isAllowedModel(body.model) ? body.model.trim() : "auto";
    const reasoningLevel: ReasoningLevel =
      body.reasoningLevel === "low" || body.reasoningLevel === "high"
        ? body.reasoningLevel
        : "medium";
    const locale = body.locale === "ru" || body.locale === "kz" ? body.locale : "en";
    const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 3) : [];
    const useAmazonSearch = Boolean(body.useAmazonSearch);

    const result = await orchestratePrivateChat({
      invoiceId,
      messages,
      attachments,
      requestedModel,
      reasoningLevel,
      mode: body.mode || "general",
      locale,
      useAmazonSearch,
      useWebSearch: Boolean(body.useWebSearch),
      useFileGenerator: body.useFileGenerator !== false,
      spendAuthorizationId: body.spendAuthorizationId || undefined,
      byok:
        body.byok && typeof body.byok === "object"
          ? {
              geminiKey:
                typeof body.byok.geminiKey === "string"
                  ? body.byok.geminiKey.trim().slice(0, 160)
                  : undefined,
              openrouterKey:
                typeof body.byok.openrouterKey === "string"
                  ? body.byok.openrouterKey.trim().slice(0, 160)
                  : undefined,
            }
          : undefined,
    });

    const priorCost = invoice.overpayCostCents ?? 0;
    updateInvoice(invoiceId, {
      status: "fulfilled",
      overpayInferenceOrderId: result.orderId,
      overpayCostCents: Number((priorCost + result.chargedCents).toFixed(4)),
      fulfilledAt: new Date().toISOString(),
    });

    const receipt = createSelectiveDisclosureReceipt({
      network: invoice.network,
      paymentMode: invoice.paymentMode,
      serviceId: useAmazonSearch ? "private-shopping-agent" : body.mode || "general",
      serviceTitle: useAmazonSearch ? "Private AI Shopping Agent" : "ZPayAI Private Agent",
      invoiceId: invoice.invoiceId,
      zip321Uri: invoice.zip321Uri,
      memoText: invoice.memoText,
      outputText: result.output,
      priceUsdCents: invoice.priceUsdCents,
      quotedZec: invoice.quotedZec,
      overpayInferenceCostCents: result.chargedCents,
    });

    return NextResponse.json(
      {
        ...result,
        receipt,
        economics: computeSelfFundingEconomics(),
      },
      { headers }
    );
  } catch (err) {
    if (err instanceof OverpayApiError) {
      return NextResponse.json(
        { error: sanitizeErrorMessage(err), code: err.code || "overpay_error" },
        { status: err.status >= 400 && err.status < 600 ? err.status : 502, headers }
      );
    }
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Chat request failed.") },
      { status: 400, headers }
    );
  }
}
