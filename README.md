![ZPayAI — Private AI, settled in Zcash](./public/brand/zpay-hero-banner.png)

# ZPayAI — Private Self-Funding AI Storefront on Zcash + Overpay

> **Primary Category:** Category I — Payments, Finance & Commerce  
> **Sponsored Challenge:** Overpay.com Challenge — Open for Business  
> **License:** MIT ([LICENSE](./LICENSE))  
> **Built for:** Zcash Build Weekend 2026 (December 19–20, 2026)  
> **Live Demo URL:** https://zpay-ai.vercel.app  
> **Demo Video (2:50, 13.6 MB):** https://t.me/zcashkz/595/1874  
> **Automated Tests:** `25/25` passing (`ZIP-321` + Security Hardening) · Fully Responsive (Desktop, Tablet & Mobile)

---

## 1. Team

- **Name:** Nurislam Merdyas (Нурислам Мердяс)
- **Role:** Solo Full-Stack & Zcash Integration Developer

*(Personal contact details are submitted strictly through the official `buildz.cash/submit` form and omitted from public repository files.)*

---

## 2. Project Description

### What problem does ZPayAI solve?
Using modern AI tools today requires creating accounts, surrendering personal email/phone metadata, attaching a bank card, paying \$20+/month recurring subscriptions, and leaving persistent prompt histories tied to your financial identity. Students, freelancers, and privacy-conscious users often just want **one-off, private AI tasks** (auditing a contract, checking code for privacy leaks, translating confidential text, polishing a pitch, or anonymously searching Amazon) without creating accounts or leaking their payment trail.

### Who is it for?
- Privacy-conscious developers, students, and freelancers (including Kazakhstan & global builders) who want pay-per-use AI without subscriptions, KYC, or prompt retention.
- AI agent builders exploring Overpay's **self-funding agent loop** — an AI service that earns ZEC from users and reloads its own Overpay inference credits autonomously.

### How does it work?
```mermaid
flowchart LR
  U["User (No Login, No Card)"] -->|"1. Picks AI Service & Enters Ephemeral Prompt"| App["ZPayAI Storefront"]
  App -->|"2. Generates ZIP-321 Shielded URI + QR + <=512B Memo"| U
  U -->|"3. Confirms Payment (Testnet TAZ / Overpay ZEC Load)"| App
  App -->|"4. Calls Metered Overpay API (AI Inference / Amazon Search)"| OP["Overpay API v1"]
  OP -->|"5. Returns Output + Exact Cent Cost (Unused Refunded)"| App
  App -->|"6. Streams Result + SHA-256 Selective Disclosure Receipt (Zero Prompt Stored)"| U
  App -.->|"7. Autonomous Self-Funding Loop: ZEC Surplus -> Shielded Allowance u1..."| OP
```

### What works now?
1. **Full-Width Multi-Turn Private AI Chat & Clean Resilient Orchestrator (`src/lib/ai/orchestrator.ts`):**
   - Familiar workspace interface with `Auto` smart routing, 3-level reasoning (`Low / Med / High`), live response stopwatch (`⏱ X.Xs`), clean compact file attachment chips (PDF/DOCX/code extracted in RAM, never dumped into chat bubbles), full multi-turn context, static collapsible & drag-resizable panels, and 1-click **Wipe & close** panic button.
   - **Multi-Provider Overpay Auto-Recovery & Syntax Self-Heal:** Routes across empirically benchmarked Overpay models (`GPT-6 Luna`, `Llama 3.3 70B`, `GPT Mini`, `Gemini Flash`, `Claude Haiku`, `DeepSeek Flash`, `Claude Sonnet`) with strict wall-clock deadline guards (zero silent hangs), polite backoff on transient `$0` `upstream_unavailable` gateway rejections, bounded auto-continuation, and automatic 0ms server-side JS syntax validation (`node:vm`) for generated HTML/3D apps.
   - **Per-Chat Privacy Control (`Private RAM` vs `Saved`):** Choose per conversation whether messages stay strictly in volatile RAM or are saved locally in the left sidebar.
   - **1-Time Zcash Session Unlock:** A single shielded ZIP-321 payment automatically opens an **Overpay Spend Session** (`POST /api/v1/spend_authorizations`), with transparent fallback to metered per-turn deposits (100% unused cents refunded automatically).
2. **Project Studio, File/Folder Delivery & Live Playable Preview (`ArtifactStudioPane.tsx`):**
   - AI outputs structured plans (`:::plan`) and multi-file/folder projects (`:::file`), automatically delivering 1-click file downloads, formatted A4 UTF-8 Word `.doc` exports, client-side `.zip` archives (`jszip`), and a live sandboxed HTML5/Canvas/3D preview with runtime error capture + 1-click **"Fix with AI"**.
3. **Zero-Knowledge Local Vault Password (No Server Account Needed):**
   - Preserves Zcash's strict no-account ethos while protecting local saved chats on shared devices via client-side WebCrypto **PBKDF2 (120,000 iterations, SHA-256) + AES-256-GCM** encryption (`src/lib/security/vault.ts`) and a Lock Screen (`VaultLockScreen.tsx`).
4. **Built-In Collapsible Multi-Tab Right Workspace (`RightWorkspacePane.tsx` & `SideBrowserPane.tsx`):**
   - Multi-tab side panel supporting **Private Browser** (4 private engines: DuckDuckGo, direct live YouTube `youtube-nocookie.com` player, Wikipedia, Overpay + SSRF-hardened Rich Reader), **File Studio**, **Side Question**, and **Plugins**.
5. **Built-In `Amazon Search ($0.03)` Agentic Commerce Plugin:**
   - Toggle **Amazon** inside the chat composer to run an autonomous shopping pipeline: Overpay Amazon Product Search (`$0.03`, with graceful private DuckDuckGo `/dp/<ASIN>` fallback if the search worker is busy) → Overpay AI comparison → clickable cards with **Buy with ZEC on Overpay** (`https://overpay.com/?link=...&via=agent`).
6. **System-Wide Security Hardening (`src/lib/security/guard.ts` & `next.config.ts`):**
   - Strict CSP, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `HSTS`, `Cache-Control: no-store, private` on all APIs, sliding-window rate limiter, strict model whitelist, Bearer/key redaction, and SSRF redirect blocking.
7. **Standards-Compliant ZIP-321 Engine & Client-Side SHA-256 Receipt Verifier (`Pay & QR`):**
   - Unified (`u1`/`utest1`) & Sapling (`zs1`/`ztestsapling1`) validation, strict 512-byte Base64URL memo checks, `zcash:` wallet deep links, and offline browser WebCrypto `SHA-256` receipt verification.
8. **Unified Self-Funding `Balance` Tab, Styling & Full Workspace Settings:**
   - Live Core credits balance, standing shielded **Allowance Address (`u1...`)** with QR, ZEC Load orders, Spend Session controls, and anonymous **Recent operations** table; plus interactive crisp dot-particle breathing canvas (`AmbientBackground.tsx`), **Styling** presets & custom colors, animated **Light / Dark** themes, and full **EN / RU / KZ** localization.

---

## 3. Zcash Integration, Privacy & Legal Compliance

### Zcash Tools, Libraries & Protocols Used
- **ZIP-321 (Zcash Payment Requests):** Custom strict encoder, decoder, amount validator, and QR generator (`src/lib/zcash/zip321.ts`).
- **Shielded Addresses & 512-Byte Encrypted Memos:** Unified (`utest1...` / `u1...`) and Sapling (`ztestsapling1...` / `zs1...`) validation with Base64URL opaque invoice binding.
- **Overpay Zcash Protocol:** Standing shielded allowance address (`u1...`) and on-chain ZEC credit load orders (`POST /api/v1/merchant_credits/load/zcash`).
- **Network Used:** Defaults to **Zcash Testnet (TAZ)** in safe non-commercial prototype mode; supports live Overpay ZEC credit loading when `OVERPAY_API_KEY` is configured.

### What Zcash Enforces vs. What the Application Enforces
| Layer | Guaranteed By | Details |
| --- | --- | --- |
| On-chain payment & memo privacy | **Zcash Protocol** | Shielded Unified/Sapling pools conceal sender, recipient, amount, and the encrypted 512-byte invoice memo from public chain observers. |
| Zero accounts, zero server logs & local vault | **ZPayAI Application** | No sign-up, cookies, IP tracking, or server database storage of prompts/answers. Private chats stay strictly in volatile RAM; optional Saved chats are stored locally in the browser and can be encrypted with client-side WebCrypto PBKDF2 + AES-256-GCM. |
| Spend caps & ZEC credit reload | **Overpay API / Operator** | Overpay enforces developer key spend limits, metered Spend Sessions, and 3-confirmation ZEC allowance crediting. |
| AI text generation | **Upstream AI Providers via Overpay** | Prompts are transiently forwarded over HTTPS to Overpay's inference provider to generate responses. |

### What information remains private, and who can access it?
- **Public blockchain observers:** See no sender, recipient, amount, or invoice memo for shielded Zcash transactions.
- **ZPayAI server:** Stores only anonymous invoice metadata (`invoiceId`, `serviceId`, USD/ZEC quote, metered cost cents) in volatile memory. Prompts, AI responses, emails, and wallet seeds are **never stored**.
- **User:** Receives the AI output directly and may optionally download a `Selective Disclosure Receipt` containing only SHA-256 commitments.

### Republic of Kazakhstan Legal & Compliance Notice
Under the Law of the Republic of Kazakhstan "On Digital Assets," the Kazakhstani Tenge (KZT) is the sole legal tender in Kazakhstan, and direct commercial acceptance of unsecured cryptocurrencies for goods/services inside Kazakhstan is prohibited outside licensed fiat-conversion providers (AIFC / National Bank of Kazakhstan). **ZPayAI is strictly a non-commercial open-source hackathon prototype** defaulting to **Zcash Testnet (TAZ)** and prepaid Overpay developer credits. Displayed KZT equivalents are informational reference conversions only and do not represent fiat KZT settlement.

---

## 4. Installation

### Prerequisites
- **Node.js** 18+ (tested on Node.js v26.13.1)
- **npm** 9+
- **Git**

### Installation Steps
```bash
git clone https://github.com/nurislamzarabotok-ctrl/zpay-ai.git
cd zpay-ai
npm install
```

---

## 5. Running the Project

### Configuration (Optional — Works Out-of-the-Box in Sandbox Mode!)
Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

Configure environment variables in `.env.local` (never commit real keys):
```env
# Optional: paste your Overpay Developer Key for live AI Inference, Spend Sessions & ZEC Allowance
# Get $50 free hackathon credits at https://overpay.com/zcash-build
OVERPAY_API_KEY=

# Optional overrides (safe defaults shown)
OVERPAY_BASE_URL=https://overpay.com
ZCASH_NETWORK=testnet
ZCASH_TESTNET_SHIELDED_ADDRESS=
```

> **Judge-friendly out-of-the-box behavior:**
> - **With `OVERPAY_API_KEY`:** Executes live Overpay AI Inference, live Amazon Product Search, live Core balance & shielded `u1...` allowance address lookup, live Spend Sessions, and live ZEC load orders.
> - **Without `OVERPAY_API_KEY`:** Runs cleanly in explicitly labeled **Judge Sandbox Mode** so every screen, ZIP-321 QR flow, receipt hash, and self-funding dashboard can still be tested immediately.

### Start Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### Production Build
```bash
npm run build
npm run start
```

---

## 6. Testing

### Automated Test Suite (Vitest)
```bash
npm test
npm run typecheck
```
**Expected results:** All **24 automated unit tests** (`src/lib/zcash/zip321.test.ts` — 13 tests; `src/lib/security/security.test.ts` — 11 tests) pass — verifying Unified/Sapling/Transparent address rules, privacy warnings, UTF-8/Kazakh/Cyrillic Base64URL memo round-trips, exact 512-byte vs 513-byte boundary checks, ZIP-321 amount limits, SHA-256 Selective Disclosure Receipts, stateless HMAC-SHA256 invoice token signing/tamper rejection, self-funding surplus math, model whitelisting, rate limiting, Bearer redaction, Private Browser SSRF protection, artifact path traversal guards, platform embed resolution, and truncation/Word formatting — and `tsc --noEmit` exits with 0 errors.

### Manual End-to-End Verification
1. Open the **Chat** tab, choose **Private (RAM)** or **Saved** mode, pick a model (e.g., `Claude Haiku · Anthropic`), optionally enable **Amazon Search ($0.03)**, and send a prompt.
2. Verify the inline **Zcash ZIP-321 QR + `zcash:utest1...` URI** card (`<= 512 B` memo) appears on the first turn.
3. Click **Confirm Testnet Payment & Unlock Session**, observe the live Overpay Spend Session unlock, AI response, exact metered cost, product cards (with **Preview** in Side Browser & **Buy with ZEC** links), and follow-up turn without re-scanning QR.
4. Click **Receipt** on any assistant message, open **Pay & QR → Verify Receipt**, and confirm client-side WebCrypto `SHA-256` verification passes.
5. Click **Browser** in the top-right header to open the collapsible Side Browser, load `https://overpay.com/llms.txt` in Private Reader mode, and toggle the left sidebar collapse button.
6. Open **Settings** (bottom-left) to test Theme (`System`/`Light`/`Dark`), Contrast (`Strong`), Font/Size, Accent color, and **Local Vault Password** (AES-256-GCM Lock Screen).
7. Switch to **Balance** to inspect live Core credits, the standing `u1...` allowance address QR, Spend Session controls, and anonymous **Recent operations**.

---

## 7. Project Limitations

- **Testnet Sandbox confirmation:** In default Testnet Sandbox Mode (without a local `zecd` / `lightwalletd` viewing-key server), confirming a TAZ invoice is explicitly labeled as simulated (`testnet_sandbox_simulated`). Live on-chain verification is available via Overpay's `POST /api/v1/merchant_credits/load/zcash` flow (`overpay_onchain_verified`).
- **Volatile session ledger:** Anonymous invoice/economics telemetry is kept in volatile server memory (resets on cold server restart) by design to avoid persisting user activity.
- **No automated outbound `zecd` broadcasting daemon bundled:** While the Treasury tab fetches and displays the live Overpay standing allowance address (`u1...`) for self-funding reloads, automatic outbound `sendtoaddress` requires an external self-hosted `zecd` wallet daemon with private spending keys (intentionally omitted from web serverless runtimes for security).
- **Overpay upstream AI inference constraints (platform-level):** Overpay's `AI Inference` listing is asynchronous poll-based (not token-streaming SSE), does not expose a `reasoning_effort` parameter (certain reasoning models like `claude-haiku-5.5` and `deepseek-v4.1-flash-1214` can consume hidden `reasoning_tokens` out of `max_tokens`), and upstream provider pools can return transient `$0` `upstream_unavailable` rejections during peak load. ZPayAI mitigates these transparently via its multi-provider `Auto` router (`GPT-6 Luna` + `Llama 3.3 70B` 0%-reasoning fallback), bounded wall-clock deadlines, and automatic continuation + JS syntax repair.
- **KZT figures are informational only:** Live ZEC/USD/KZT reference rates come from CoinGecko (with offline fallback) and do not perform fiat KZT settlement.

---

## 8. Existing Work, Attribution & AI Assistance

- **Work completed before Build Weekend:** None. All application code, tests, and documentation were created from scratch during Zcash Build Weekend (December 19–20, 2026).
- **Third-party libraries & licenses:** Next.js (MIT), React (MIT), Tailwind CSS (MIT), `qrcode` (MIT), `lucide-react` (ISC), Vitest (MIT), TypeScript (Apache-2.0).
- **External APIs & specs referenced:** Overpay API v1 (`https://overpay.com/docs`), Zcash ZIP-321 (`https://zips.z.cash/zip-0321`), CoinGecko public price API.
- **AI Assistance Disclosure:** Built with AI coding assistance (Google Antigravity / Gemini) for requirements synthesis, TypeScript scaffolding, UI components, test authoring, and documentation drafting. Every file, architectural decision, API integration, and test case was reviewed, executed, and verified by the author.

---

## 9. Submitted Version & Demo

- **Repository URL:** https://github.com/nurislamzarabotok-ctrl/zpay-ai
- **Submitted version:** Exact 40-character commit hash (`git rev-parse HEAD`) submitted via `https://buildz.cash/submit`.
- **Demo Video:** *(add `https://t.me/zcashkz/...` link once posted in `https://t.me/zcashkz/595`)*
- **Live Application URL:** https://zpay-ai.vercel.app
