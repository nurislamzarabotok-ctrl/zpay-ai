import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  getClientRateKey,
  noStoreHeaders,
  parseSafePublicHttpsUrl,
  sanitizeErrorMessage,
} from "@/lib/security/guard";

export const dynamic = "force-dynamic";

interface ExtractedLink {
  label: string;
  url: string;
}

/**
 * Rich Private Reader 2.0:
 * Preserves headings, lists, readable paragraphs, safe HTTPS hero image, AND clickable links
 * so users can genuinely browse sites that block iframe embedding.
 */
function htmlToRichReader(
  html: string,
  baseUrl: URL
): { title: string; content: string; links: ExtractedLink[]; heroImage: string | null } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? titleMatch[1].replace(/\s+/g, " ").trim() : "";

  const ogImgMatch = html.match(
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i
  );
  let heroImage: string | null = null;
  if (ogImgMatch?.[1]) {
    try {
      const resolved = new URL(ogImgMatch[1], baseUrl).toString();
      heroImage = parseSafePublicHttpsUrl(resolved)?.toString() || null;
    } catch {
      heroImage = null;
    }
  }

  // Extract safe clickable links for in-pane navigation
  const links: ExtractedLink[] = [];
  const seenUrls = new Set<string>();
  const linkRegex = /<a[^>]+href=["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = linkRegex.exec(html)) !== null && links.length < 18) {
    const label = lm[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!label || label.length < 3 || label.length > 90) continue;
    try {
      const resolved = new URL(lm[1], baseUrl).toString();
      const safe = parseSafePublicHttpsUrl(resolved)?.toString();
      if (!safe || seenUrls.has(safe)) continue;
      seenUrls.add(safe);
      links.push({ label, url: safe });
    } catch {
      // ignore invalid relative href
    }
  }

  const cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<svg[\s\S]*?<\/svg>/gi, "")
    .replace(/<nav[\s\S]*?<\/nav>/gi, "")
    .replace(/<(h1|h2|h3)[^>]*>([\s\S]*?)<\/\1>/gi, "\n## $2\n")
    .replace(/<pre[^>]*>([\s\S]*?)<\/pre>/gi, "\n```\n$1\n```\n")
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, "\n- $1")
    .replace(/<(p|div|section|article|br|tr)[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return { title, content: cleaned.slice(0, 7500), links, heroImage };
}

/**
 * SSRF-hardened Private Reader 2.0 proxy for the built-in Right Pane Browser.
 */
export async function GET(req: NextRequest) {
  const headers = noStoreHeaders();
  const rl = checkRateLimit({
    key: getClientRateKey(req, "browser_preview"),
    limit: 30,
    windowMs: 5 * 60_000,
  });
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit reached. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429, headers }
    );
  }

  const rawUrl = req.nextUrl.searchParams.get("url")?.trim() || "";
  let currentUrl = parseSafePublicHttpsUrl(rawUrl);
  if (!currentUrl) {
    return NextResponse.json(
      { error: "Only public HTTPS URLs are allowed in Private Browser." },
      { status: 403, headers }
    );
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    let res: Response | null = null;

    for (let hop = 0; hop <= 3; hop++) {
      res = await fetch(currentUrl.toString(), {
        method: "GET",
        headers: {
          Accept: "text/markdown, text/plain;q=0.9, text/html;q=0.8",
          "User-Agent": "ZPayAI-PrivateReader/2.0",
        },
        redirect: "manual",
        signal: controller.signal,
        cache: "no-store",
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) break;
        const resolved = new URL(location, currentUrl).toString();
        const nextSafe = parseSafePublicHttpsUrl(resolved);
        if (!nextSafe) {
          clearTimeout(timer);
          return NextResponse.json(
            { error: "Redirect to a private or non-HTTPS destination was blocked." },
            { status: 403, headers }
          );
        }
        currentUrl = nextSafe;
        continue;
      }
      break;
    }

    clearTimeout(timer);
    if (!res) {
      return NextResponse.json({ error: "Could not fetch page preview." }, { status: 502, headers });
    }

    const contentType = res.headers.get("content-type") || "";
    const rawBody = await res.text();
    const xFrame = res.headers.get("x-frame-options") || "";
    const csp = res.headers.get("content-security-policy") || "";
    const iframeBlocked =
      /deny|sameorigin/i.test(xFrame) || /frame-ancestors\s+(?:'none'|'self')/i.test(csp);

    if (contentType.includes("markdown") || contentType.includes("text/plain")) {
      return NextResponse.json(
        {
          url: currentUrl.toString(),
          hostname: currentUrl.hostname,
          status: res.status,
          title: currentUrl.hostname,
          format: "markdown",
          iframeBlocked,
          heroImage: null,
          links: [],
          content: rawBody.slice(0, 7500),
        },
        { headers }
      );
    }

    const extracted = htmlToRichReader(rawBody, currentUrl);
    return NextResponse.json(
      {
        url: currentUrl.toString(),
        hostname: currentUrl.hostname,
        status: res.status,
        title: extracted.title || currentUrl.hostname,
        format: "reader",
        iframeBlocked,
        heroImage: extracted.heroImage,
        links: extracted.links,
        content: extracted.content || "Page loaded, but no readable text was extracted.",
      },
      { headers }
    );
  } catch (err) {
    return NextResponse.json(
      { error: sanitizeErrorMessage(err, "Could not fetch page preview.") },
      { status: 502, headers }
    );
  }
}
