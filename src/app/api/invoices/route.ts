import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { createZcashLoadOrder, isOverpayConfigured } from "@/lib/overpay/client";
import { checkRateLimit, getClientRateKey, noStoreHeaders, sanitizeErrorMessage } from "@/lib/security/guard";
import { getServiceById } from "@/lib/services/catalog";
import { saveInvoice, signInvoiceToken } from "@/lib/store/ledger";
import { getZecPriceQuote, usdCentsToKzt, usdCentsToZec } from "@/lib/zcash/pricing";
import {
  buildInvoiceMemo,
  buildZip321Uri,
  DEFAULT_TESTNET_DEMO_ADDRESS,
  validateZcashAddress,
} from "@/lib/zcash/zip321";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const headers = noStoreHeaders();
  const rl = checkRateLimit({
    key: getClientRateKey(req, "invoices"),
    limit: 25,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many invoice requests. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }
  try {
    const body = (await req.json()) as {
      serviceId?: string;
      paymentMode?: "testnet_sandbox" | "overpay_zec_load";
      loadAmountCents?: number;
    };

    const service = body.serviceId ? getServiceById(body.serviceId) : undefined;
    if (!service) {
      return NextResponse.json({ error: "Unknown serviceId." }, { status: 400 });
    }

    const paymentMode =
      body.paymentMode === "overpay_zec_load" ? "overpay_zec_load" : "testnet_sandbox";

    const quote = await getZecPriceQuote();
    const invoiceId = `inv_${crypto.randomBytes(6).toString("hex")}`;
    const memoText = buildInvoiceMemo(invoiceId, service.id);

    // Mode 1: Real Overpay on-chain ZEC credit load (self-funding deposit, min $1.00 = 100 cents)
    if (paymentMode === "overpay_zec_load") {
      if (!isOverpayConfigured()) {
        return NextResponse.json(
          {
            error:
              "OVERPAY_API_KEY is not configured. Use Testnet Sandbox Mode or add your Overpay developer key to .env.local.",
          },
          { status: 400 }
        );
      }

      const loadCents = Math.max(100, Number(body.loadAmountCents) || 100);
      const loadOrder = await createZcashLoadOrder(loadCents);
      const address = String(loadOrder.address || "");
      const quotedZec = String(loadOrder.amount_zec || usdCentsToZec(loadCents, quote.zecUsd));

      // Wrap in valid ZIP-321 URI (omit memo only if address happens to be transparent)
      const addrCheck = validateZcashAddress(address);
      const zip321 = addrCheck.valid
        ? buildZip321Uri({
            address,
            amount: quotedZec,
            memo: addrCheck.shielded ? memoText : undefined,
            label: "ZPayAI Overpay Load",
            message: `Self-funding reload for ${service.title}`,
          })
        : {
            uri: loadOrder.payment_uri || `zcash:${address}?amount=${quotedZec}`,
            addressInfo: addrCheck,
            memoBytes: 0,
            amount: quotedZec,
          };

      const qrDataUrl = await QRCode.toDataURL(zip321.uri, {
        width: 280,
        margin: 1,
        color: { dark: "#0a0a0c", light: "#ffffff" },
      });

      const overpayLoadOrderId = String(loadOrder.order_id || loadOrder.id || "");
      const record = {
        invoiceId,
        serviceId: service.id,
        serviceTitle: service.title,
        network: "mainnet" as const,
        paymentMode: "overpay_zec_load" as const,
        status: "awaiting_payment" as const,
        priceUsdCents: loadCents,
        quotedZec,
        zip321Uri: zip321.uri,
        memoText,
        overpayLoadOrderId,
        createdAt: new Date().toISOString(),
      };
      saveInvoice(record);

      return NextResponse.json(
        {
          invoice: record,
          invoiceToken: signInvoiceToken(record),
          address,
          addressInfo: zip321.addressInfo,
          memoBytes: zip321.memoBytes,
          priceKzt: usdCentsToKzt(loadCents, quote.usdKzt),
          qrDataUrl,
          watchedUntil: loadOrder.watched_until || null,
        },
        { headers }
      );
    }

    // Mode 2 (Default Safe Non-Commercial Mode): Zcash Testnet (TAZ) ZIP-321 Shielded Invoice
    const configuredTestnetAddr = process.env.ZCASH_TESTNET_SHIELDED_ADDRESS?.trim();
    const address =
      configuredTestnetAddr && validateZcashAddress(configuredTestnetAddr).shielded
        ? configuredTestnetAddr
        : DEFAULT_TESTNET_DEMO_ADDRESS;

    const quotedZec = usdCentsToZec(service.priceUsdCents, quote.zecUsd);
    const zip321 = buildZip321Uri({
      address,
      amount: quotedZec,
      memo: memoText,
      label: "ZPayAI Testnet",
      message: `${service.title} (TAZ Testnet Prototype)`,
    });

    const qrDataUrl = await QRCode.toDataURL(zip321.uri, {
      width: 280,
      margin: 1,
      color: { dark: "#0a0a0c", light: "#ffffff" },
    });

    const record = {
      invoiceId,
      serviceId: service.id,
      serviceTitle: service.title,
      network: "testnet" as const,
      paymentMode: "testnet_sandbox" as const,
      status: "awaiting_payment" as const,
      priceUsdCents: service.priceUsdCents,
      quotedZec,
      zip321Uri: zip321.uri,
      memoText,
      createdAt: new Date().toISOString(),
    };
    saveInvoice(record);

    return NextResponse.json(
      {
        invoice: record,
        invoiceToken: signInvoiceToken(record),
        address,
        addressInfo: zip321.addressInfo,
        memoBytes: zip321.memoBytes,
        priceKzt: usdCentsToKzt(service.priceUsdCents, quote.usdKzt),
        qrDataUrl,
        isDemoTestnetAddress: !configuredTestnetAddr,
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Failed to create ZIP-321 invoice.") },
      { status: 500, headers }
    );
  }
}
