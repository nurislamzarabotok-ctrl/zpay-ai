import { describe, expect, it } from "vitest";
import {
  buildFileTree,
  detectTruncatedOutput,
  extractArtifactsFromMarkdown,
  extractPlanFromMarkdown,
  markdownToWordDocument,
  sanitizeArtifactPath,
  stitchContinuation,
  stripProtocolBlocksFromChat,
} from "@/lib/artifacts/parser";
import { resolvePlatformEmbed } from "@/lib/browser/embedResolver";
import { extractPhotoKeywords } from "@/lib/browser/search";
import { isImageGenRequestPrompt, isPhotoRequestPrompt } from "@/lib/ai/orchestrator";
import { signInvoiceToken, verifyInvoiceToken } from "@/lib/store/ledger";
import {
  checkRateLimit,
  isAllowedModel,
  isSafeHttpsUrl,
  isSafeZcashUri,
  noStoreHeaders,
  parseSafePublicHttpsUrl,
  sanitizeConversation,
  sanitizeErrorMessage,
} from "./guard";

describe("System Security Guards", () => {
  it("enforces zero-cache private headers on API responses", () => {
    const headers = noStoreHeaders();
    expect(headers["Cache-Control"]).toContain("no-store");
    expect(headers["Cache-Control"]).toContain("private");
    expect(headers["X-Robots-Tag"]).toContain("noindex");
  });

  it("whitelists approved Overpay & Direct Turbo models and rejects arbitrary model strings", () => {
    expect(isAllowedModel("~anthropic/claude-haiku-latest")).toBe(true);
    expect(isAllowedModel("~openai/gpt-mini-latest")).toBe(true);
    expect(isAllowedModel("direct:gemini-3.5-flash-lite")).toBe(true);
    expect(isAllowedModel("direct:gemini-3.5-flash")).toBe(true);
    expect(isAllowedModel("or:openrouter/free")).toBe(true);
    expect(isAllowedModel("or:z-ai/glm-5.3:free")).toBe(true);
    expect(isAllowedModel("~x-ai/grok-latest")).toBe(true);
    expect(isAllowedModel("malicious/unlisted-model")).toBe(false);
    expect(isAllowedModel("")).toBe(false);
    expect(isAllowedModel(null)).toBe(false);
  });

  it("sanitizes conversation turns and rejects empty or non-user trailing payloads", () => {
    const clean = sanitizeConversation([
      { role: "system", content: "attempted injection" },
      { role: "user", content: "  Hello ZPayAI  " },
      { role: "assistant", content: "Hi!" },
      { role: "user", content: "Follow-up question" },
    ]);
    expect(clean).toHaveLength(3);
    expect(clean[0].role).toBe("user");
    expect(clean[0].content).toBe("Hello ZPayAI");

    expect(() => sanitizeConversation([])).toThrow();
    expect(() => sanitizeConversation([{ role: "assistant", content: "only assistant" }])).toThrow();
    expect(() =>
      sanitizeConversation([{ role: "user", content: "x".repeat(33000) }])
    ).toThrow(/maximum length/);
  });

  it("blocks javascript: and non-HTTPS URLs while accepting safe HTTPS & ZIP-321 URIs", () => {
    expect(isSafeHttpsUrl("https://overpay.com/?link=https://www.amazon.com/dp/B08DHL1YDL")).toBe(
      true
    );
    expect(isSafeHttpsUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeHttpsUrl("http://insecure.example.com")).toBe(false);

    expect(isSafeZcashUri("zcash:utest1abc123?amount=0.01&memo=eyJ2IjoxfQ")).toBe(true);
    expect(isSafeZcashUri("javascript:alert(1)")).toBe(false);
  });

  it("redacts Bearer tokens, Overpay, Gemini, and OpenRouter API keys from error messages", () => {
    const safe = sanitizeErrorMessage(
      new Error(
        "Failed with Authorization: Bearer ovp_secret_1234567890abcdef and AIzaSyDummySecretKey123456789012345 and sk-or-v1-1234567890abcdef123456"
      )
    );
    expect(safe).not.toContain("ovp_secret_1234567890abcdef");
    expect(safe).not.toContain("AIzaSyDummySecretKey123456789012345");
    expect(safe).not.toContain("sk-or-v1-1234567890abcdef123456");
    expect(safe).toContain("[REDACTED]");
    expect(safe).toContain("[REDACTED_KEY]");
  });

  it("enforces sliding-window rate limits per client key", () => {
    const key = `test-client-${Date.now()}`;
    const t0 = 1_000_000;
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000, nowMs: t0 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000, nowMs: t0 + 1000 }).allowed).toBe(
      true
    );
    const blocked = checkRateLimit({ key, limit: 2, windowMs: 10_000, nowMs: t0 + 2000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(8);

    // After window passes, requests are allowed again
    expect(checkRateLimit({ key, limit: 2, windowMs: 10_000, nowMs: t0 + 11_000 }).allowed).toBe(
      true
    );
  });

  it("blocks SSRF localhost, RFC1918, metadata, and non-HTTPS targets in Private Browser", () => {
    expect(parseSafePublicHttpsUrl("https://overpay.com/llms.txt")?.hostname).toBe("overpay.com");
    expect(parseSafePublicHttpsUrl("buildz.cash")?.toString()).toBe("https://buildz.cash/");
    expect(parseSafePublicHttpsUrl("http://localhost:3000")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://127.0.0.1/admin")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://169.254.169.254/latest/meta-data")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://192.168.1.1")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://[::1]/secret")).toBeNull();
    expect(parseSafePublicHttpsUrl("https://user:pass@overpay.com")).toBeNull();
    expect(parseSafePublicHttpsUrl("javascript:alert(1)")).toBeNull();
  });

  it("sanitizes AI artifact paths against traversal and builds nested folder trees", () => {
    expect(sanitizeArtifactPath("project/src/index.html")).toBe("project/src/index.html");
    expect(sanitizeArtifactPath("../secret/.env")).toBeNull();
    expect(sanitizeArtifactPath("src/../../etc/passwd")).toBeNull();
    expect(sanitizeArtifactPath("C:\\Windows\\system32\\cmd.exe")).toBe("Windows/system32/cmd.exe");

    const sampleMd = [
      `Here is your project:`,
      `:::file path="app/src/index.html"`,
      `<h1>Hi</h1>`,
      `:::endfile`,
      `:::file path="../evil.sh"`,
      `rm -rf /`,
      `:::endfile`,
      `:::file path="app/README.md"`,
      `# Demo`,
      `:::endfile`,
    ].join("\n");

    const parsed = extractArtifactsFromMarkdown(sampleMd);
    expect(parsed).toHaveLength(2);
    expect(parsed.map((f) => f.path)).toEqual(["app/src/index.html", "app/README.md"]);

    const tree = buildFileTree(parsed);
    expect(tree).toHaveLength(1);
    expect(tree[0].type).toBe("folder");
    expect(tree[0].name).toBe("app");
    expect(tree[0].children?.map((n) => n.name)).toEqual(["src", "README.md"]);
  });

  it("resolves privacy-enhanced embeds for YouTube, Vimeo, Figma, CodePen, and blocks unsafe URLs", () => {
    const yt = resolvePlatformEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    expect(yt?.platform).toBe("youtube");
    expect(yt?.embedUrl).toContain("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");

    const ytShort = resolvePlatformEmbed("https://youtu.be/xJ5r9Y0c-4o");
    expect(ytShort?.embedUrl).toContain("youtube-nocookie.com/embed/xJ5r9Y0c-4o");

    const vimeo = resolvePlatformEmbed("https://vimeo.com/123456789");
    expect(vimeo?.embedUrl).toContain("player.vimeo.com/video/123456789?dnt=1");

    const figma = resolvePlatformEmbed("https://www.figma.com/design/abc123/Demo");
    expect(figma?.platform).toBe("figma");

    expect(resolvePlatformEmbed("http://localhost:3000/watch?v=1234567")).toBeNull();
    expect(resolvePlatformEmbed("javascript:alert(1)")).toBeNull();
  });

  it("resiliently extracts truncated :::file blocks, parses :::plan checklists, strips protocol markup, and builds Word docs", () => {
    const truncated = [
      `:::plan`,
      `- [x] Researched live sources`,
      `- [x] Drafted Word report`,
      `:::endplan`,
      `Brief summary for the user.`,
      `:::file path="geopolitics/report.doc"`,
      `# Geopolitics Report`,
      `| Region | Status |`,
      `| --- | --- |`,
      `| Europe | Active |`,
    ].join("\n");

    const plan = extractPlanFromMarkdown(truncated);
    expect(plan).toHaveLength(2);
    expect(plan[0].title).toBe("Researched live sources");

    const files = extractArtifactsFromMarkdown(truncated);
    expect(files).toHaveLength(1);
    expect(files[0].path).toBe("geopolitics/report.doc");
    expect(files[0].language).toBe("word");

    const cleanChat = stripProtocolBlocksFromChat(truncated);
    expect(cleanChat).toBe("Brief summary for the user.");
    expect(cleanChat).not.toContain(":::file");
    expect(cleanChat).not.toContain(":::plan");

    const wordHtml = markdownToWordDocument("report.doc", files[0].content);
    expect(wordHtml).toContain("urn:schemas-microsoft-com:office:word");
    expect(wordHtml).toContain("<h1>Geopolitics Report</h1>");
    expect(wordHtml).toContain("<table>");

    // Universal truncation detector & overlap-deduplicating stitcher
    expect(detectTruncatedOutput(truncated, files).incomplete).toBe(true);
    expect(detectTruncatedOutput("Complete answer.", []).incomplete).toBe(false);
    expect(detectTruncatedOutput("```ts\nconst x = 1;", []).reason).toBe("unclosed_code_fence");

    const stitched = stitchContinuation(
      "function init() { score = 0; draw();",
      "score = 0; draw(); loop(); }"
    );
    expect(stitched).toBe("function init() { score = 0; draw(); loop(); }");
  });

  it("signs and verifies stateless HMAC-SHA256 invoice tokens and rejects tampering", () => {
    const rec = {
      invoiceId: "inv_deadbeef1234",
      serviceId: "private-shopping-agent",
      serviceTitle: "Private Shopping",
      network: "testnet" as const,
      paymentMode: "testnet_sandbox" as const,
      status: "paid_ready" as const,
      priceUsdCents: 50,
      quotedZec: "0.00075",
      zip321Uri: "zcash:utest1demo?amount=0.00075",
      memoText: "{\"v\":1}",
      createdAt: "2026-12-20T00:00:00Z",
    };
    const token = signInvoiceToken(rec);
    expect(verifyInvoiceToken(token, rec.invoiceId)?.status).toBe("paid_ready");
    expect(verifyInvoiceToken(token, "inv_other")).toBeNull();
    expect(verifyInvoiceToken(`${token}tampered`, rec.invoiceId)).toBeNull();
  });

  it("auto-compacts long multi-turn code conversations instead of throwing context-limit errors", () => {
    const bigHtml = "<html>" + "a".repeat(15000) + "</html>";
    const turns = [
      { role: "user", content: "Create 3D game" },
      { role: "assistant", content: bigHtml },
      { role: "user", content: "Upgrade 1" },
      { role: "assistant", content: bigHtml },
      { role: "user", content: "Upgrade 2" },
      { role: "assistant", content: bigHtml },
      { role: "user", content: "Upgrade 3" },
      { role: "assistant", content: bigHtml },
      { role: "user", content: "Upgrade 4" },
      { role: "assistant", content: bigHtml },
      { role: "user", content: "Fix mouse look and enemies" },
    ];
    const clean = sanitizeConversation(turns);
    expect(clean[clean.length - 1].content).toBe("Fix mouse look and enemies");
    // Most recent assistant turn keeps full HTML, older turns compacted so total stays fast & bounded
    expect(clean[clean.length - 2].content.length).toBeGreaterThan(14000);
    expect(clean[1].content.length).toBeLessThan(2600);
  });

  it("distinguishes real internet photo search from AI image generation across languages", () => {
    expect(isPhotoRequestPrompt("покажи фото BMW M5 на закате")).toBe(true);
    expect(isPhotoRequestPrompt("скинь фотки Алматы ночью")).toBe(true);
    expect(isPhotoRequestPrompt("show me photos of red tulips")).toBe(true);
    expect(isPhotoRequestPrompt("как выглядит МиГ-31")).toBe(true);
    expect(isPhotoRequestPrompt("сурет көрсет Астана")).toBe(true);
    expect(isPhotoRequestPrompt("нарисуй киберпанк кота в космосе")).toBe(false);

    expect(isImageGenRequestPrompt("нарисуй киберпанк кота в космосе")).toBe(true);
    expect(isImageGenRequestPrompt("создай фото логотипа стартапа")).toBe(true);
    expect(isImageGenRequestPrompt("generate an image of a futuristic Almaty")).toBe(true);
    expect(isImageGenRequestPrompt("покажи фото BMW M5")).toBe(false);

    const kw = extractPhotoKeywords("покажи пожалуйста красивые фото BMW M5 на закате");
    expect(kw.original.toLowerCase()).toContain("bmw m5");
  });
});
