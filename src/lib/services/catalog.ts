export interface AiMicroService {
  id: string;
  title: string;
  tagline: string;
  categoryBadge: string;
  priceUsdCents: number;
  estOverpayCostCents: number;
  overpayListingType: "shopping_agent" | "ai_inference" | "amazon_search";
  placeholderInput: string;
  sampleInput: string;
  systemPrompt: string;
}

export const AI_MICRO_SERVICES: AiMicroService[] = [
  {
    id: "private-shopping-agent",
    title: "Private AI Shopping Agent",
    tagline:
      "2-step autonomous agent: searches live Amazon via Overpay ($0.03), compares options with AI, and generates private ZEC buy links.",
    categoryBadge: "2-Step Overpay Agent",
    priceUsdCents: 50,
    estOverpayCostCents: 3.3,
    overpayListingType: "shopping_agent",
    placeholderInput:
      "Describe what you want to buy privately with Zcash (e.g., YubiKey 5C NFC hardware security key)...",
    sampleInput: "YubiKey 5C NFC hardware security key",
    systemPrompt: "",
  },
  {
    id: "privacy-code-audit",
    title: "Privacy & Code Audit",
    tagline: "Find security bugs, secret leaks, and Zcash privacy mistakes in your code.",
    categoryBadge: "Security & Zcash",
    priceUsdCents: 50,
    estOverpayCostCents: 1,
    overpayListingType: "ai_inference",
    placeholderInput: "Paste a code snippet, wallet architecture, or attach a source file...",
    sampleInput:
      "We built a checkout API that saves every customer's email, IP address, and transparent t1-address in Postgres, and sends payment memos in plain text URL params without checking 512-byte bounds. What privacy and Zcash risks exist?",
    systemPrompt:
      "You are a senior Zcash security & privacy engineer. Reply in the same language as the user's input. Give a concise, structured audit with: 1) Critical Privacy Leaks (Markdown table), 2) Zcash Protocol Fixes (shielded u1/zs1, ZIP-321 Base64URL <=512B memo, viewing keys, zero PII), 3) Trust Assumptions (Zcash-enforced vs App-enforced). Keep it crisp and actionable.",
  },
  {
    id: "contract-redflag",
    title: "Contract Review",
    tagline: "Spot risky clauses in freelance agreements, NDAs, and terms privately.",
    categoryBadge: "Zero-Retention Legal AI",
    priceUsdCents: 50,
    estOverpayCostCents: 1,
    overpayListingType: "ai_inference",
    placeholderInput: "Paste a contract clause, NDA, or attach a text document...",
    sampleInput:
      "Clause 7: Contractor transfers all intellectual property including pre-existing personal tools worldwide forever without additional fee. Client may terminate immediately without paying for in-progress milestones and disputes shall be resolved exclusively in Client's home jurisdiction.",
    systemPrompt:
      "You are an expert contract risk reviewer (not a lawyer; include a brief non-legal-advice line). Reply in the same language as the user's input. Analyze the pasted clause in Markdown: 1) Risk Score (Low/Medium/High), 2) Key Red Flags, 3) Suggested Safer Redline Wording. Be concise and practical.",
  },
  {
    id: "kz-ru-en-translator",
    title: "KZ / RU / EN Translation",
    tagline: "Accurate private translation across Kazakh, Russian, and English.",
    categoryBadge: "KZ · RU · EN",
    priceUsdCents: 30,
    estOverpayCostCents: 1,
    overpayListingType: "ai_inference",
    placeholderInput: "Paste text in Kazakh, Russian, or English and specify target language(s)...",
    sampleInput:
      "Translate into clean English and Kazakh: ZPayAI — это приватный ИИ-сервис с оплатой через Zcash без регистрации, карт и хранения переписки.",
    systemPrompt:
      "You are a native-level executive translator across Kazakh, Russian, and English. Provide accurate, natural translations clearly labeled by language, preserving technical terminology (Zcash, shielded address, ZIP-321). Be concise.",
  },
  {
    id: "pitch-readme-polisher",
    title: "Text & Pitch Editor",
    tagline: "Turn rough notes into clear resumes, pitches, or clean documentation.",
    categoryBadge: "Builder Productivity",
    priceUsdCents: 40,
    estOverpayCostCents: 1,
    overpayListingType: "ai_inference",
    placeholderInput: "Paste your rough project notes, pitch paragraph, or README draft...",
    sampleInput:
      "Our app lets people pay for single AI requests with Zcash QR codes instead of $20/month subscriptions, using Overpay API to cover its own AI costs.",
    systemPrompt:
      "You are a winning hackathon mentor. Reply in the same language as the user's input. Rewrite the rough notes into: 1) Punchy One-Liner, 2) 30-Second Pitch, 3) 4 Crisp Value Bullets highlighting Zcash privacy & real-world utility. Output clean Markdown.",
  },
];

export function getServiceById(id: string): AiMicroService | undefined {
  return AI_MICRO_SERVICES.find((s) => s.id === id);
}
