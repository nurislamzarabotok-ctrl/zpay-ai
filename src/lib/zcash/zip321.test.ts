import { describe, expect, it } from "vitest";
import {
  buildInvoiceMemo,
  buildZip321Uri,
  createSelectiveDisclosureReceipt,
  decodeZip321Memo,
  DEFAULT_TESTNET_DEMO_ADDRESS,
  encodeZip321Memo,
  formatZip321Amount,
  MAX_ZCASH_MEMO_BYTES,
  parseZip321Uri,
  sha256Hex,
  validateZcashAddress,
} from "./zip321";
import { usdCentsToKzt, usdCentsToZec } from "./pricing";
import { computeSelfFundingEconomics, saveInvoice, updateInvoice } from "../store/ledger";
import {
  buildOverpayAmazonUrl,
  extractSearchQuery,
  parseAmazonSearchProducts,
} from "../overpay/client";

const SAMPLE_MAINNET_UNIFIED =
  "u1qpatys7zsy922792000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";
const SAMPLE_MAINNET_TRANSPARENT = "t1Rv4exT7bqhZqi2j7xz8bUHDMxwosrjADU";

describe("Zcash Address Validation & Privacy Checks", () => {
  it("accepts testnet and mainnet unified shielded addresses", () => {
    const testnet = validateZcashAddress(DEFAULT_TESTNET_DEMO_ADDRESS);
    expect(testnet.valid).toBe(true);
    expect(testnet.network).toBe("testnet");
    expect(testnet.shielded).toBe(true);

    const mainnet = validateZcashAddress(SAMPLE_MAINNET_UNIFIED);
    expect(mainnet.valid).toBe(true);
    expect(mainnet.network).toBe("mainnet");
    expect(mainnet.shielded).toBe(true);
  });

  it("flags transparent t-addresses with a privacy warning", () => {
    const res = validateZcashAddress(SAMPLE_MAINNET_TRANSPARENT);
    expect(res.valid).toBe(true);
    expect(res.shielded).toBe(false);
    expect(res.privacyWarning).toContain("Transparent");
  });

  it("rejects malformed or empty addresses", () => {
    expect(validateZcashAddress("").valid).toBe(false);
    expect(validateZcashAddress("not-a-zcash-address").valid).toBe(false);
    expect(validateZcashAddress("0x1234567890abcdef").valid).toBe(false);
  });
});

describe("ZIP-321 Shielded Memo Encoding & 512-Byte Protocol Limit", () => {
  it("round-trips UTF-8 text including Cyrillic & Kazakh characters without Base64 padding", () => {
    const text = "ZPayAI — Приватная оплата в ZEC · Қазақстан 2026";
    const { encoded, byteLength } = encodeZip321Memo(text);
    expect(encoded).not.toContain("=");
    expect(encoded).not.toContain("+");
    expect(encoded).not.toContain("/");
    expect(byteLength).toBe(Buffer.from(text, "utf8").length);

    const decoded = decodeZip321Memo(encoded);
    expect(decoded.decoded).toBe(text);
    expect(decoded.byteLength).toBe(byteLength);
  });

  it("accepts exact 512-byte memos and rejects 513-byte memos", () => {
    const exact512 = "a".repeat(MAX_ZCASH_MEMO_BYTES);
    expect(encodeZip321Memo(exact512).byteLength).toBe(512);

    const over512 = "a".repeat(MAX_ZCASH_MEMO_BYTES + 1);
    expect(() => encodeZip321Memo(over512)).toThrow(/512-byte/);
  });
});

describe("ZIP-321 Payment Request URI Generation & Parsing", () => {
  it("builds and round-trip parses a valid shielded ZIP-321 URI", () => {
    const memo = buildInvoiceMemo("inv_test01", "privacy-code-audit");
    const built = buildZip321Uri({
      address: DEFAULT_TESTNET_DEMO_ADDRESS,
      amount: "0.01250000",
      memo,
      label: "ZPayAI Testnet",
      message: "Security audit invoice",
    });

    expect(built.uri.startsWith(`zcash:${DEFAULT_TESTNET_DEMO_ADDRESS}?`)).toBe(true);
    expect(built.amount).toBe("0.0125");
    expect(built.memoBytes).toBeLessThanOrEqual(512);

    const parsed = parseZip321Uri(built.uri);
    expect(parsed.address).toBe(DEFAULT_TESTNET_DEMO_ADDRESS);
    expect(parsed.amount).toBe("0.0125");
    expect(parsed.memoDecoded).toBe(memo);
    expect(parsed.label).toBe("ZPayAI Testnet");
    expect(parsed.message).toBe("Security audit invoice");
  });

  it("forbids attaching shielded memos to transparent addresses", () => {
    expect(() =>
      buildZip321Uri({
        address: SAMPLE_MAINNET_TRANSPARENT,
        amount: "0.01",
        memo: "secret note",
      })
    ).toThrow(/forbids attaching a shielded memo/);
  });

  it("rejects invalid ZEC amounts", () => {
    expect(() => formatZip321Amount("0")).toThrow();
    expect(() => formatZip321Amount("-1.5")).toThrow();
    expect(() => formatZip321Amount("21000001")).toThrow();
    expect(() => formatZip321Amount("abc")).toThrow();
  });
});

describe("Selective Disclosure Receipt & Self-Funding Economics", () => {
  it("generates verifiable SHA-256 commitments without storing prompts", () => {
    const memo = buildInvoiceMemo("inv_rcpt99", "contract-redflag");
    const output = "Audit Result: Clause 7 is high risk.";
    const receipt = createSelectiveDisclosureReceipt({
      network: "testnet",
      paymentMode: "testnet_sandbox",
      serviceId: "contract-redflag",
      serviceTitle: "Private Contract Auditor",
      invoiceId: "inv_rcpt99",
      zip321Uri: `zcash:${DEFAULT_TESTNET_DEMO_ADDRESS}?amount=0.01`,
      memoText: memo,
      outputText: output,
      priceUsdCents: 50,
      quotedZec: "0.011905",
      overpayInferenceCostCents: 2,
    });

    expect(receipt.memoCommitmentSha256).toBe(sha256Hex(memo));
    expect(receipt.outputCommitmentSha256).toBe(sha256Hex(output));
    expect(receipt.economics.netTreasurySurplusCents).toBe(48);
    expect(receipt.economics.selfFundingRatio).toBe(25);
    expect(receipt.privacyGuarantees.promptStoredOnServer).toBe(false);
  });

  it("converts USD cents to ZEC and KZT cleanly and tracks self-funding surplus", () => {
    expect(usdCentsToZec(50, 50)).toBe("0.01");
    expect(usdCentsToKzt(50, 510)).toBe(255);

    saveInvoice({
      invoiceId: "inv_econ_1",
      serviceId: "privacy-code-audit",
      serviceTitle: "Zcash Privacy Auditor",
      network: "testnet",
      paymentMode: "testnet_sandbox",
      status: "paid_ready",
      priceUsdCents: 50,
      quotedZec: "0.012",
      zip321Uri: `zcash:${DEFAULT_TESTNET_DEMO_ADDRESS}?amount=0.012`,
      memoText: '{"v":1}',
      createdAt: new Date().toISOString(),
    });
    updateInvoice("inv_econ_1", {
      status: "fulfilled",
      overpayCostCents: 2,
      fulfilledAt: new Date().toISOString(),
    });

    const econ = computeSelfFundingEconomics();
    expect(econ.totalOrdersFulfilled).toBeGreaterThanOrEqual(1);
    expect(econ.netSurplusCents).toBeGreaterThanOrEqual(48);
    expect(econ.estimatedSelfFundedFutureCalls).toBeGreaterThanOrEqual(20);
  });
});

describe("Overpay Agentic Commerce Helpers", () => {
  it("builds official Overpay private ZEC checkout hand-off links from ASINs or URLs", () => {
    const fromAsin = buildOverpayAmazonUrl("B08DHL1YDL");
    expect(fromAsin.asin).toBe("B08DHL1YDL");
    expect(fromAsin.amazonUrl).toBe("https://www.amazon.com/dp/B08DHL1YDL");
    expect(fromAsin.overpayBuyUrl).toBe(
      "https://overpay.com/?link=https%3A%2F%2Fwww.amazon.com%2Fdp%2FB08DHL1YDL&quantity=1&via=agent"
    );

    const fromUrl = buildOverpayAmazonUrl("https://www.amazon.com/dp/b09b2y73p6/ref=sr_1_1", 2);
    expect(fromUrl.asin).toBe("B09B2Y73P6");
    expect(fromUrl.overpayBuyUrl).toContain("quantity=2&via=agent");
  });

  it("parses both JSON and plaintext Amazon Product Search responses and deduplicates ASINs", () => {
    const jsonPayload = JSON.stringify({
      results: [
        {
          title: "YubiKey 5C NFC",
          asin: "B08DHL1YDL",
          price: "$55.00",
          rating: 4.8,
          image_url: "https://m.media-amazon.com/images/I/test.jpg",
        },
        {
          title: "Duplicate YubiKey",
          asin: "B08DHL1YDL",
          price: "$55.00",
        },
      ],
    });
    const parsedJson = parseAmazonSearchProducts(jsonPayload);
    expect(parsedJson).toHaveLength(1);
    expect(parsedJson[0].asin).toBe("B08DHL1YDL");
    expect(parsedJson[0].overpayBuyUrl).toContain("via=agent");

    const plainPayload = [
      "1. YubiKey Security Key C NFC - $29.00",
      "   https://www.amazon.com/dp/B09B2Y73P6",
    ].join("\n");
    const parsedPlain = parseAmazonSearchProducts(plainPayload);
    expect(parsedPlain).toHaveLength(1);
    expect(parsedPlain[0].asin).toBe("B09B2Y73P6");
    expect(parsedPlain[0].price).toBe("$29.00");
  });

  it("sanitizes long user prompts into clean search queries", () => {
    const q = extractSearchQuery("Find best «YubiKey 5C NFC» hardware key! https://example.com");
    expect(q).not.toContain("https://");
    expect(q).toContain("YubiKey 5C NFC");
  });
});
