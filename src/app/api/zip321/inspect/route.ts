import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";
import { buildZip321Uri, parseZip321Uri } from "@/lib/zcash/zip321";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      mode?: "parse" | "build";
      uri?: string;
      address?: string;
      amount?: string;
      memo?: string;
      label?: string;
      message?: string;
    };

    if (body.mode === "build") {
      const built = buildZip321Uri({
        address: body.address || "",
        amount: body.amount,
        memo: body.memo,
        label: body.label,
        message: body.message,
      });
      const qrDataUrl = await QRCode.toDataURL(built.uri, {
        width: 240,
        margin: 1,
        color: { dark: "#0a0a0c", light: "#ffffff" },
      });
      const parsed = parseZip321Uri(built.uri);
      return NextResponse.json({ built, parsed, qrDataUrl });
    }

    const parsed = parseZip321Uri(body.uri || "");
    const qrDataUrl = await QRCode.toDataURL(parsed.raw, {
      width: 240,
      margin: 1,
      color: { dark: "#0a0a0c", light: "#ffffff" },
    });
    return NextResponse.json({ parsed, qrDataUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid ZIP-321 input." },
      { status: 400 }
    );
  }
}
