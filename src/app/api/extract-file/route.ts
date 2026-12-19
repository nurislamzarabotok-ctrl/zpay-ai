import { createHash } from "crypto";
import mammoth from "mammoth";
import { NextRequest, NextResponse } from "next/server";
import { extractText } from "unpdf";
import {
  checkRateLimit,
  getClientRateKey,
  noStoreHeaders,
  sanitizeErrorMessage,
} from "@/lib/security/guard";

export const dynamic = "force-dynamic";

const MAX_UPLOAD_BYTES = 6 * 1024 * 1024; // 6 MB cap in RAM

/**
 * Zero-retention RAM-only document extractor for .pdf and .docx uploads.
 * Never writes files to disk; immediately discards raw bytes after returning text.
 */
export async function POST(req: NextRequest) {
  const headers = noStoreHeaders();
  const rl = checkRateLimit({
    key: getClientRateKey(req, "extract_file"),
    limit: 20,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400, headers });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "File exceeds the 6 MB privacy limit." },
        { status: 413, headers }
      );
    }

    const name = file.name || "document";
    const ext = name.split(".").pop()?.toLowerCase() || "";
    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const sha256Short = createHash("sha256").update(bytes).digest("hex").slice(0, 12);

    if (ext === "pdf") {
      const result = await extractText(bytes, { mergePages: true });
      const text = (Array.isArray(result.text) ? result.text.join("\n\n") : String(result.text || ""))
        .replace(/\s+\n/g, "\n")
        .trim();
      return NextResponse.json(
        {
          name,
          ext: "pdf",
          pages: result.totalPages || 1,
          sha256Short,
          text: text.slice(0, 18000),
          truncated: text.length > 18000,
        },
        { headers }
      );
    }

    if (ext === "docx") {
      const buffer = Buffer.from(arrayBuffer);
      const result = await mammoth.extractRawText({ buffer });
      const text = (result.value || "").trim();
      return NextResponse.json(
        {
          name,
          ext: "docx",
          sha256Short,
          text: text.slice(0, 18000),
          truncated: text.length > 18000,
        },
        { headers }
      );
    }

    return NextResponse.json(
      { error: "Only .pdf and .docx require server RAM extraction; text/code/images are parsed locally." },
      { status: 400, headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Could not extract document text.") },
      { status: 422, headers }
    );
  }
}
