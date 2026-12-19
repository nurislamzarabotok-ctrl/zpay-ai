import crypto from "node:crypto";

export const MAX_ZCASH_MEMO_BYTES = 512;
export const MAX_ZCASH_SUPPLY = 21_000_000;

export type ZcashAddressKind =
  | "mainnet_unified"
  | "mainnet_sapling"
  | "mainnet_transparent"
  | "testnet_unified"
  | "testnet_sapling"
  | "testnet_transparent"
  | "invalid";

export interface AddressValidationResult {
  valid: boolean;
  kind: ZcashAddressKind;
  network: "mainnet" | "testnet" | "unknown";
  shielded: boolean;
  privacyWarning?: string;
}

export interface Zip321Params {
  address: string;
  amount?: string | number;
  memo?: string;
  label?: string;
  message?: string;
}

export interface ParsedZip321Uri {
  raw: string;
  address: string;
  addressInfo: AddressValidationResult;
  amount?: string;
  memoRawBase64Url?: string;
  memoDecoded?: string;
  memoBytes?: number;
  label?: string;
  message?: string;
}

export interface SelectiveDisclosureReceipt {
  schema: "zpayai.receipt.v1";
  receiptId: string;
  createdAt: string;
  network: "testnet" | "mainnet";
  paymentMode: "testnet_sandbox" | "overpay_zec_load";
  serviceId: string;
  serviceTitle: string;
  invoiceId: string;
  zip321Uri: string;
  memoCommitmentSha256: string;
  outputCommitmentSha256: string;
  economics: {
    priceUsdCents: number;
    quotedZec: string;
    overpayInferenceCostCents: number;
    netTreasurySurplusCents: number;
    selfFundingRatio: number;
  };
  privacyGuarantees: {
    promptStoredOnServer: false;
    outputStoredOnServer: false;
    accountOrPiiRequired: false;
    zcashEnforced: string;
    appEnforced: string;
  };
}

/**
 * Validates Zcash address prefixes and structural syntax (ZIP-316 / Sapling / Transparent).
 */
export function validateZcashAddress(address: string): AddressValidationResult {
  const trimmed = address.trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return { valid: false, kind: "invalid", network: "unknown", shielded: false };
  }

  // Bech32m Mainnet Unified Address (u1...)
  if (/^u1[02-9ac-hj-np-z]{60,300}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "mainnet_unified",
      network: "mainnet",
      shielded: true,
    };
  }

  // Bech32m Testnet Unified Address (utest1...)
  if (/^utest1[02-9ac-hj-np-z]{60,300}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "testnet_unified",
      network: "testnet",
      shielded: true,
    };
  }

  // Bech32 Mainnet Sapling Shielded Address (zs1...)
  if (/^zs1[02-9ac-hj-np-z]{70,90}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "mainnet_sapling",
      network: "mainnet",
      shielded: true,
    };
  }

  // Bech32 Testnet Sapling Shielded Address (ztestsapling1...)
  if (/^ztestsapling1[02-9ac-hj-np-z]{60,90}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "testnet_sapling",
      network: "testnet",
      shielded: true,
    };
  }

  // Transparent Mainnet (t1 / t3)
  if (/^t[13][1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "mainnet_transparent",
      network: "mainnet",
      shielded: false,
      privacyWarning:
        "Transparent t-addresses expose sender, recipient, and amount on-chain and do NOT support encrypted shielded memos. Use a Unified (u1...) or Sapling (zs1...) address.",
    };
  }

  // Transparent Testnet (tm / t2)
  if (/^t[m2][1-9A-HJ-NP-Za-km-z]{33}$/.test(trimmed)) {
    return {
      valid: true,
      kind: "testnet_transparent",
      network: "testnet",
      shielded: false,
      privacyWarning:
        "Transparent testnet address exposes transaction metadata and does not support shielded memos. Use utest1... or ztestsapling1... instead.",
    };
  }

  return { valid: false, kind: "invalid", network: "unknown", shielded: false };
}

/**
 * Encodes a UTF-8 memo string to RFC 4648 Base64URL without padding (per ZIP-321).
 * Throws if UTF-8 byte length exceeds Zcash's 512-byte shielded memo limit.
 */
export function encodeZip321Memo(memoText: string): {
  encoded: string;
  byteLength: number;
} {
  const bytes = Buffer.from(memoText, "utf8");
  if (bytes.length > MAX_ZCASH_MEMO_BYTES) {
    throw new Error(
      `Shielded memo exceeds Zcash 512-byte limit (${bytes.length} bytes). Shorten the memo payload.`
    );
  }
  const encoded = bytes
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
  return { encoded, byteLength: bytes.length };
}

/**
 * Decodes a ZIP-321 Base64URL memo back into UTF-8 text and checks the 512-byte limit.
 */
export function decodeZip321Memo(base64Url: string): {
  decoded: string;
  byteLength: number;
} {
  if (!/^[A-Za-z0-9\-_]+$/.test(base64Url)) {
    throw new Error("Invalid Base64URL characters in ZIP-321 memo parameter.");
  }
  const normalized = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  const bytes = Buffer.from(normalized + padding, "base64");
  if (bytes.length > MAX_ZCASH_MEMO_BYTES) {
    throw new Error(`Decoded memo exceeds 512-byte protocol limit (${bytes.length} bytes).`);
  }
  return { decoded: bytes.toString("utf8"), byteLength: bytes.length };
}

/**
 * Validates and formats a ZEC decimal amount per ZIP-321 (up to 8 decimal places, <= 21M ZEC).
 */
export function formatZip321Amount(amount: string | number): string {
  const str = typeof amount === "number" ? amount.toFixed(8) : amount.trim();
  if (!/^\d+(\.\d+)?$/.test(str)) {
    throw new Error(`Invalid ZIP-321 amount format: "${str}"`);
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num <= 0 || num > MAX_ZCASH_SUPPLY) {
    throw new Error(`ZIP-321 amount must be > 0 and <= ${MAX_ZCASH_SUPPLY} ZEC.`);
  }
  // Trim trailing fractional zeros while keeping up to 8 decimal places
  const fixed = num.toFixed(8).replace(/\.?0+$/, "");
  return fixed;
}

/**
 * Builds a standards-compliant ZIP-321 Zcash payment request URI.
 * Spec: https://zips.z.cash/zip-0321
 */
export function buildZip321Uri(params: Zip321Params): {
  uri: string;
  addressInfo: AddressValidationResult;
  memoBytes: number;
  amount?: string;
} {
  const address = params.address.trim();
  const addressInfo = validateZcashAddress(address);
  if (!addressInfo.valid) {
    throw new Error(`Invalid Zcash address: "${address}"`);
  }

  const queryParts: string[] = [];
  let formattedAmount: string | undefined;
  let memoBytes = 0;

  if (params.amount !== undefined && params.amount !== "") {
    formattedAmount = formatZip321Amount(params.amount);
    queryParts.push(`amount=${formattedAmount}`);
  }

  if (params.memo && params.memo.length > 0) {
    if (!addressInfo.shielded) {
      throw new Error(
        "ZIP-321 forbids attaching a shielded memo to a transparent t-address. Use a Unified (u1/utest1) or Sapling (zs1/ztestsapling1) address."
      );
    }
    const { encoded, byteLength } = encodeZip321Memo(params.memo);
    memoBytes = byteLength;
    queryParts.push(`memo=${encoded}`);
  }

  if (params.label && params.label.trim()) {
    queryParts.push(`label=${encodeURIComponent(params.label.trim())}`);
  }

  if (params.message && params.message.trim()) {
    queryParts.push(`message=${encodeURIComponent(params.message.trim())}`);
  }

  const uri = queryParts.length > 0 ? `zcash:${address}?${queryParts.join("&")}` : `zcash:${address}`;
  return { uri, addressInfo, memoBytes, amount: formattedAmount };
}

/**
 * Parses and validates a ZIP-321 payment request URI (`zcash:<addr>?...`).
 */
export function parseZip321Uri(rawUri: string): ParsedZip321Uri {
  const trimmed = rawUri.trim();
  if (!trimmed.toLowerCase().startsWith("zcash:")) {
    throw new Error("ZIP-321 URI must start with 'zcash:'.");
  }

  const withoutScheme = trimmed.slice(6);
  const qIndex = withoutScheme.indexOf("?");
  const address = qIndex === -1 ? withoutScheme : withoutScheme.slice(0, qIndex);
  const queryString = qIndex === -1 ? "" : withoutScheme.slice(qIndex + 1);

  const addressInfo = validateZcashAddress(address);
  if (!addressInfo.valid) {
    throw new Error(`Invalid Zcash address in URI: "${address}"`);
  }

  const result: ParsedZip321Uri = {
    raw: trimmed,
    address,
    addressInfo,
  };

  if (queryString) {
    const seenKeys = new Set<string>();
    for (const pair of queryString.split("&")) {
      if (!pair) continue;
      const eqIdx = pair.indexOf("=");
      if (eqIdx === -1) continue;
      const key = pair.slice(0, eqIdx).toLowerCase();
      const val = pair.slice(eqIdx + 1);
      if (seenKeys.has(key)) {
        throw new Error(`Duplicate ZIP-321 parameter: "${key}"`);
      }
      seenKeys.add(key);

      if (key === "amount") {
        result.amount = formatZip321Amount(decodeURIComponent(val));
      } else if (key === "memo") {
        if (!addressInfo.shielded) {
          throw new Error("Transparent address cannot carry a ZIP-321 memo parameter.");
        }
        const { decoded, byteLength } = decodeZip321Memo(val);
        result.memoRawBase64Url = val;
        result.memoDecoded = decoded;
        result.memoBytes = byteLength;
      } else if (key === "label") {
        result.label = decodeURIComponent(val);
      } else if (key === "message") {
        result.message = decodeURIComponent(val);
      }
    }
  }

  return result;
}

/**
 * Builds a compact structured ZPayAI shielded invoice memo (< 120 bytes, well inside 512-byte limit).
 * Note: Never includes user prompts or personal identifiers — only an opaque invoice reference.
 */
export function buildInvoiceMemo(invoiceId: string, serviceId: string): string {
  return JSON.stringify({
    v: 1,
    app: "ZPayAI",
    inv: invoiceId,
    svc: serviceId,
  });
}

export function sha256Hex(input: string): string {
  return crypto.createHash("sha256").update(input, "utf8").digest("hex");
}

/**
 * Creates a downloadable Selective Disclosure Receipt proving payment & AI delivery
 * without revealing or persisting the user's private prompt or output on the server.
 */
export function createSelectiveDisclosureReceipt(args: {
  network: "testnet" | "mainnet";
  paymentMode: "testnet_sandbox" | "overpay_zec_load";
  serviceId: string;
  serviceTitle: string;
  invoiceId: string;
  zip321Uri: string;
  memoText: string;
  outputText: string;
  priceUsdCents: number;
  quotedZec: string;
  overpayInferenceCostCents: number;
}): SelectiveDisclosureReceipt {
  const netSurplus = Math.max(0, args.priceUsdCents - args.overpayInferenceCostCents);
  const ratio =
    args.overpayInferenceCostCents > 0
      ? Number((args.priceUsdCents / args.overpayInferenceCostCents).toFixed(2))
      : 0;

  return {
    schema: "zpayai.receipt.v1",
    receiptId: `rcpt_${crypto.randomBytes(6).toString("hex")}`,
    createdAt: new Date().toISOString(),
    network: args.network,
    paymentMode: args.paymentMode,
    serviceId: args.serviceId,
    serviceTitle: args.serviceTitle,
    invoiceId: args.invoiceId,
    zip321Uri: args.zip321Uri,
    memoCommitmentSha256: sha256Hex(args.memoText),
    outputCommitmentSha256: sha256Hex(args.outputText),
    economics: {
      priceUsdCents: args.priceUsdCents,
      quotedZec: args.quotedZec,
      overpayInferenceCostCents: args.overpayInferenceCostCents,
      netTreasurySurplusCents: netSurplus,
      selfFundingRatio: ratio,
    },
    privacyGuarantees: {
      promptStoredOnServer: false,
      outputStoredOnServer: false,
      accountOrPiiRequired: false,
      zcashEnforced:
        "Shielded Unified/Sapling addresses conceal sender, recipient, amount, and encrypted 512-byte memo on the Zcash ledger.",
      appEnforced:
        "ZPayAI processes prompts ephemerally in memory, stores zero PII or prompts, and forwards inference strictly through metered Overpay API calls.",
    },
  };
}

/**
 * Syntactically valid Zcash Testnet (TAZ) demonstration Unified Address for non-commercial sandbox testing
 * when the operator does not configure ZCASH_TESTNET_SHIELDED_ADDRESS in .env.local.
 */
export const DEFAULT_TESTNET_DEMO_ADDRESS =
  "utest1zpay2dem0testnet0sh2elded0address000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000";
