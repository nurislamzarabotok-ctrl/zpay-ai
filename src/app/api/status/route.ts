import { NextResponse } from "next/server";
import QRCode from "qrcode";
import {
  isGeminiDirectConfigured,
  isOpenRouterConfigured,
} from "@/lib/ai/directProviders";
import { noStoreHeaders, sanitizeErrorMessage } from "@/lib/security/guard";
import {
  getAllowanceAddress,
  getCreditTransactions,
  getMerchantCredits,
  isOverpayConfigured,
  OVERPAY_MODELS,
} from "@/lib/overpay/client";
import { AI_MICRO_SERVICES } from "@/lib/services/catalog";
import { computeSelfFundingEconomics } from "@/lib/store/ledger";
import { getZecPriceQuote, usdCentsToKzt, usdCentsToZec } from "@/lib/zcash/pricing";

export const dynamic = "force-dynamic";

export async function GET() {
  const quote = await getZecPriceQuote();
  const overpayConfigured = isOverpayConfigured();
  const economics = computeSelfFundingEconomics();

  let overpayStatus: {
    configured: boolean;
    connected: boolean;
    error?: string;
    coreBalanceCents: number | null;
    allowanceAddress: {
      address: string;
      paymentUri: string;
      requiredConfirmations: number;
      qrDataUrl: string;
    } | null;
    recentTransactions: Record<string, unknown>[];
  } = {
    configured: overpayConfigured,
    connected: false,
    coreBalanceCents: null,
    allowanceAddress: null,
    recentTransactions: [],
  };

  if (overpayConfigured) {
    try {
      const [credits, allowance, transactions] = await Promise.all([
        getMerchantCredits(),
        getAllowanceAddress(),
        getCreditTransactions().catch(() => []),
      ]);

      const paymentUri = allowance.payment_uri || `zcash:${allowance.address}`;
      const qrDataUrl = await QRCode.toDataURL(paymentUri, {
        width: 240,
        margin: 1,
        color: { dark: "#0a0a0c", light: "#ffffff" },
      });

      overpayStatus = {
        configured: true,
        connected: true,
        coreBalanceCents: credits.coreBalanceCents,
        allowanceAddress: {
          address: allowance.address,
          paymentUri,
          requiredConfirmations: allowance.required_confirmations ?? 3,
          qrDataUrl,
        },
        recentTransactions: transactions.slice(0, 6),
      };
    } catch (err) {
      overpayStatus = {
        configured: true,
        connected: false,
        error: sanitizeErrorMessage(err, "Failed to connect to Overpay API"),
        coreBalanceCents: null,
        allowanceAddress: null,
        recentTransactions: [],
      };
    }
  }

  const services = AI_MICRO_SERVICES.map((svc) => ({
    ...svc,
    priceZec: usdCentsToZec(svc.priceUsdCents, quote.zecUsd),
    priceKzt: usdCentsToKzt(svc.priceUsdCents, quote.usdKzt),
    estMarginPercent: Number(
      (((svc.priceUsdCents - svc.estOverpayCostCents) / svc.priceUsdCents) * 100).toFixed(1)
    ),
  }));

  return NextResponse.json(
    {
      networkDefault: process.env.ZCASH_NETWORK === "mainnet" ? "mainnet" : "testnet",
      quote,
      overpay: overpayStatus,
      providers: {
        overpay: overpayStatus.connected,
        geminiDirect: isGeminiDirectConfigured(),
        openrouter: isOpenRouterConfigured(),
      },
      models: OVERPAY_MODELS,
      services,
      economics,
      security: {
        referrerPolicy: "no-referrer",
        cachePolicy: "no-store, private",
        zeroPromptRetention: true,
        rateLimitProtected: true,
        whitelistedModels: OVERPAY_MODELS.length,
      },
    },
    { headers: noStoreHeaders() }
  );
}
