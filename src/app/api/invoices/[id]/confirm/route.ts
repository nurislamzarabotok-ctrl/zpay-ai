import { NextRequest, NextResponse } from "next/server";
import { getOrder } from "@/lib/overpay/client";
import { noStoreHeaders } from "@/lib/security/guard";
import {
  getInvoice,
  saveInvoice,
  signInvoiceToken,
  updateInvoice,
  verifyInvoiceToken,
} from "@/lib/store/ledger";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const headers = noStoreHeaders();
  const { id } = await context.params;

  let body: { simulateSandbox?: boolean; testnetTxid?: string; invoiceToken?: string } = {};
  try {
    body = (await req.json()) as {
      simulateSandbox?: boolean;
      testnetTxid?: string;
      invoiceToken?: string;
    };
  } catch {
    // Empty body allowed
  }

  let invoice = getInvoice(id);
  if (!invoice && body.invoiceToken) {
    const verified = verifyInvoiceToken(body.invoiceToken, id);
    if (verified) {
      saveInvoice(verified);
      invoice = verified;
    }
  }

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404, headers });
  }

  // Real Overpay ZEC Load confirmation check
  if (invoice.paymentMode === "overpay_zec_load" && invoice.overpayLoadOrderId) {
    try {
      const order = await getOrder(invoice.overpayLoadOrderId);
      const status = String(
        order.payment_status || order.fulfillment_status || order.status || ""
      ).toLowerCase();
      const isPaid = ["paid", "confirmed", "completed", "delivered"].includes(status);
      if (isPaid) {
        const updated = updateInvoice(id, { status: "paid_ready" }) || {
          ...invoice,
          status: "paid_ready" as const,
        };
        return NextResponse.json(
          {
            paid: true,
            verificationMode: "overpay_onchain_verified",
            overpayOrderStatus: status,
            invoice: updated,
            sessionToken: signInvoiceToken(updated),
          },
          { headers }
        );
      }
      return NextResponse.json(
        {
          paid: false,
          verificationMode: "overpay_onchain_pending",
          overpayOrderStatus: status || "pending",
          message:
            "Waiting for Zcash on-chain confirmations on Overpay load order. Refresh once broadcast & confirmed.",
          invoice,
        },
        { headers }
      );
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Failed to verify Overpay load order." },
        { status: 502, headers }
      );
    }
  }

  // Safe Testnet / Judge Sandbox confirmation
  const updated = updateInvoice(id, { status: "paid_ready" }) || {
    ...invoice,
    status: "paid_ready" as const,
  };
  return NextResponse.json(
    {
      paid: true,
      verificationMode: body.testnetTxid ? "testnet_txid_declared" : "testnet_sandbox_simulated",
      testnetTxid: body.testnetTxid || null,
      invoice: updated,
      sessionToken: signInvoiceToken(updated),
    },
    { headers }
  );
}
