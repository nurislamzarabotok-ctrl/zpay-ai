import { NextRequest, NextResponse } from "next/server";
import { parseSafePublicHttpsUrl } from "@/lib/security/guard";

export const dynamic = "force-dynamic";
export const maxDuration = 20;

const MAX_IMAGE_BYTES = 6 * 1024 * 1024; // 6 MB cap

/**
 * Private SSRF-safe image proxy:
 * - Hides the user's IP/browser fingerprint from third-party image hosts (zero cookies, no referrer)
 * - Bypasses third-party hotlink 403 restrictions so real internet photos ALWAYS display cleanly in chat
 * - Strictly blocks non-HTTPS, localhost, private RFC1918/metadata IPs, and non-image MIME types
 */
export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url")?.trim() || "";
  const safeUrl = parseSafePublicHttpsUrl(rawUrl);
  if (!safeUrl) {
    return NextResponse.json({ error: "Blocked or invalid image URL." }, { status: 400 });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);

  try {
    const res = await fetch(safeUrl.toString(), {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept: "image/avif,image/webp,image/apng,image/jpeg,image/png,image/*,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
        Referer: `${safeUrl.origin}/`,
      },
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
    });

    if (!res.ok) {
      return NextResponse.json({ error: `Upstream image status ${res.status}` }, { status: 502 });
    }

    // Re-validate final URL after any HTTP redirects to prevent redirect-based SSRF
    if (res.url && !parseSafePublicHttpsUrl(res.url)) {
      return NextResponse.json({ error: "Blocked redirect target." }, { status: 403 });
    }

    const contentType = (res.headers.get("content-type") || "").toLowerCase().split(";")[0].trim();
    if (!contentType.startsWith("image/") || contentType === "image/svg+xml") {
      return NextResponse.json({ error: "Upstream response is not a safe raster image." }, { status: 415 });
    }

    const declaredLen = Number(res.headers.get("content-length") || "0");
    if (declaredLen > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Image exceeds 6 MB limit." }, { status: 413 });
    }

    const buf = await res.arrayBuffer();
    if (buf.byteLength === 0 || buf.byteLength > MAX_IMAGE_BYTES) {
      return NextResponse.json({ error: "Empty or oversized image." }, { status: 413 });
    }

    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      { error: isTimeout ? "Image fetch timed out." : "Could not load image." },
      { status: isTimeout ? 504 : 502 }
    );
  } finally {
    clearTimeout(timer);
  }
}
