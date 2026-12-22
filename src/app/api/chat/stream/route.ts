import { NextRequest, NextResponse } from "next/server";
import { MultimodalMediaPart } from "@/lib/ai/directProviders";
import { orchestratePrivateChat, ReasoningLevel } from "@/lib/ai/orchestrator";
import { isSupportedLocale, Locale } from "@/lib/i18n/translations";
import { OverpayApiError } from "@/lib/overpay/client";
import { ActiveSkillPayload } from "@/lib/skills/catalog";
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
    limit: 120,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached to protect credits. Please retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }

  let body: {
    invoiceId?: string;
    sessionToken?: string;
    messages?: unknown;
    model?: unknown;
    mode?: string;
    locale?: string;
    reasoningLevel?: ReasoningLevel;
    attachments?: Array<{ name: string; content: string }>;
    mediaParts?: Array<{ mimeType?: string; dataBase64?: string; label?: string }>;
    activeSkills?: Array<{ id?: string; name?: string; instruction?: string }>;
    useAmazonSearch?: boolean;
    useWebSearch?: boolean;
    useFileGenerator?: boolean;
    spendAuthorizationId?: string;
    byok?: { geminiKey?: string; openrouterKey?: string };
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400, headers });
  }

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

  let messages;
  try {
    messages = sanitizeConversation(body.messages);
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Invalid conversation.") },
      { status: 400, headers }
    );
  }

  const requestedModel = isAllowedModel(body.model) ? body.model.trim() : "auto";
  const reasoningLevel: ReasoningLevel =
    body.reasoningLevel === "low" || body.reasoningLevel === "high"
      ? body.reasoningLevel
      : "medium";
  const locale: Locale = isSupportedLocale(body.locale) ? body.locale : "en";
  const attachments = Array.isArray(body.attachments) ? body.attachments.slice(0, 6) : [];
  const allowedMediaMime = /^(image\/(jpeg|png|webp)|video\/(mp4|webm|quicktime))$/i;
  const mediaParts: MultimodalMediaPart[] = [];
  let totalMediaChars = 0;
  if (Array.isArray(body.mediaParts)) {
    for (const raw of body.mediaParts.slice(0, 10)) {
      const mime = typeof raw?.mimeType === "string" ? raw.mimeType.trim().toLowerCase() : "";
      const data = typeof raw?.dataBase64 === "string" ? raw.dataBase64.trim() : "";
      if (!allowedMediaMime.test(mime) || !data || data.length < 32) continue;
      if (totalMediaChars + data.length > 3_950_000) break;
      totalMediaChars += data.length;
      mediaParts.push({
        mimeType: mime,
        dataBase64: data,
        label: typeof raw?.label === "string" ? raw.label.slice(0, 140) : undefined,
      });
    }
  }
  const activeSkills: ActiveSkillPayload[] = [];
  if (Array.isArray(body.activeSkills)) {
    for (const rawSkill of body.activeSkills.slice(0, 6)) {
      const sName = typeof rawSkill?.name === "string" ? rawSkill.name.trim().slice(0, 64) : "";
      const sInstr =
        typeof rawSkill?.instruction === "string" ? rawSkill.instruction.trim().slice(0, 1000) : "";
      if (!sName || !sInstr) continue;
      activeSkills.push({
        id: typeof rawSkill?.id === "string" ? rawSkill.id.slice(0, 64) : `skill_${activeSkills.length}`,
        name: sName,
        instruction: sInstr,
      });
    }
  }

  const capturedInvoice = invoice;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, payload: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`)
          );
        } catch {
          // client disconnected
        }
      };

      try {
        const result = await orchestratePrivateChat({
          invoiceId,
          messages,
          attachments,
          mediaParts,
          activeSkills,
          requestedModel,
          reasoningLevel,
          mode: body.mode || "general",
          locale,
          useAmazonSearch: Boolean(body.useAmazonSearch),
          useWebSearch: body.useWebSearch !== false,
          useFileGenerator: body.useFileGenerator !== false,
          spendAuthorizationId: body.spendAuthorizationId?.trim() || undefined,
          byok: {
            geminiKey: body.byok?.geminiKey?.trim() || undefined,
            openrouterKey: body.byok?.openrouterKey?.trim() || undefined,
          },
          callbacks: {
            onStatus: (label) => sendEvent("status", { label }),
            onImages: (images) => sendEvent("images", { images }),
            onDelta: (chunk) => sendEvent("delta", { text: chunk }),
          },
        });

        const priorCost = capturedInvoice.overpayCostCents ?? 0;
        updateInvoice(invoiceId, {
          status: "fulfilled",
          overpayInferenceOrderId: result.orderId,
          overpayCostCents: Number((priorCost + result.chargedCents).toFixed(4)),
          fulfilledAt: new Date().toISOString(),
        });

        const receipt = createSelectiveDisclosureReceipt({
          network: capturedInvoice.network,
          paymentMode: capturedInvoice.paymentMode,
          serviceId: body.useAmazonSearch ? "private-shopping-agent" : body.mode || "general",
          serviceTitle: body.useAmazonSearch ? "Private AI Shopping Agent" : "ZPayAI Private Agent",
          invoiceId: capturedInvoice.invoiceId,
          zip321Uri: capturedInvoice.zip321Uri,
          memoText: capturedInvoice.memoText,
          outputText: result.output,
          priceUsdCents: capturedInvoice.priceUsdCents,
          quotedZec: capturedInvoice.quotedZec,
          overpayInferenceCostCents: result.chargedCents,
        });

        sendEvent("done", {
          ...result,
          receipt,
          economics: computeSelfFundingEconomics(),
        });
      } catch (err) {
        const msg =
          err instanceof OverpayApiError
            ? sanitizeErrorMessage(err.message, "Upstream AI provider returned an error.")
            : sanitizeErrorMessage(err, "Private AI request failed.");
        sendEvent("error", { error: msg });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      ...headers,
      "Content-Type": "text/event-stream; charset=utf-8",
      "X-Accel-Buffering": "no",
    },
  });
}
