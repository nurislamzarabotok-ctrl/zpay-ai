import { Locale } from "@/lib/i18n/translations";

export interface AiSkill {
  id: string;
  name: string;
  description: string;
  instruction: string;
  category: "core" | "coding" | "media" | "business" | "custom";
  builtin?: boolean;
  defaultEnabled?: boolean;
}

export interface ActiveSkillPayload {
  id: string;
  name: string;
  instruction: string;
}

interface LocalizedSkillDef {
  id: string;
  category: "core" | "coding" | "media" | "business";
  defaultEnabled?: boolean;
  name: Record<Locale, string>;
  description: Record<Locale, string>;
  instruction: string;
}

const BUILTIN_SKILL_DEFS: LocalizedSkillDef[] = [
  {
    id: "structured-clarity",
    category: "core",
    defaultEnabled: true,
    name: {
      en: "Clear & Structured Pro",
      ru: "Ясный и структурный ответ",
      kz: "Нақты және құрылымды жауап",
    },
    description: {
      en: "Eliminates raw filler: leads with the direct answer, clean headings, bullets, and concrete next steps.",
      ru: "Убирает «сырость» и воду: сразу главный ответ, чёткие заголовки, списки и практичный итог.",
      kz: "Бос сөзді алып тастайды: бірден нақты жауап, айқын тақырыптар және практикалық қорытынды.",
    },
    instruction:
      "Lead immediately with the direct answer or key takeaway (zero robotic greetings or filler). Organize complex answers with clear headings, concise bullet points, and bold highlights so the user can scan and act in seconds. Never ask the user to re-upload files or images that are already present in the chat memory.",
  },
  {
    id: "senior-engineer",
    category: "coding",
    defaultEnabled: false,
    name: {
      en: "Senior Full-Stack Architect",
      ru: "Senior Инженер-Архитектор",
      kz: "Senior Инженер-Сәулетші",
    },
    description: {
      en: "Production-grade code with edge-case handling, zero placeholders, clean UX, and runnable files.",
      ru: "Продакшен-код без заглушек и TODO, обработка граничных случаев и чистая архитектура.",
      kz: "Бос орынсыз дайын продакшен-код, қателерді өңдеу және таза архитектура.",
    },
    instruction:
      "Act as a principal full-stack engineer. Write complete, production-ready code with zero TODOs or placeholders, handle edge cases cleanly, ensure responsive layout and error handling, and briefly explain key architectural trade-offs.",
  },
  {
    id: "visual-analyst",
    category: "media",
    defaultEnabled: true,
    name: {
      en: "Photo & Video Deep Analyst",
      ru: "Глубокий аналитик Фото и Видео",
      kz: "Фото және Видео сарапшысы",
    },
    description: {
      en: "Extracts exact visual details, OCR text, UI/design critiques, and timestamped video breakdowns.",
      ru: "Точный разбор фото и видео: OCR-текст, объекты, ошибки интерфейса, таймкоды и советы.",
      kz: "Фото мен видеоны дәл талдау: OCR мәтін, объектілер, UI қателері және таймкодтар.",
    },
    instruction:
      "When photos, screenshots, or video frames are attached in the chat, systematically inspect and cite concrete visual details: exact visible text (OCR), colors/layout, UI/code bugs, objects, and chronological timestamps for videos. Remember all visual context across follow-up turns.",
  },
  {
    id: "executive-brief",
    category: "business",
    defaultEnabled: false,
    name: {
      en: "Executive Brief & Action Plan",
      ru: "Бизнес-сводка и План действий",
      kz: "Бизнес-түйіндеме және Жоспар",
    },
    description: {
      en: "Formats every answer strictly as: TL;DR → Key Facts → Pros/Risks Table → 3-Step Action Plan.",
      ru: "Строгий формат ответа: Суть (TL;DR) → Факты → Таблица плюсов/рисков → План из 3 шагов.",
      kz: "Қатаң формат: Түйін (TL;DR) → Фактілер → Тәуекел кестесі → 3 қадамдық жоспар.",
    },
    instruction:
      "MANDATORY FORMAT: Structure your entire response into exactly 4 clearly titled sections: (1) **TL;DR** (1-2 sharp sentences), (2) **Key Facts** (3-5 crisp bullets), (3) **Comparison / Risks Table** (Markdown table), and (4) **Action Plan** (numbered 1-2-3 concrete steps).",
  },
  {
    id: "security-privacy",
    category: "coding",
    defaultEnabled: false,
    name: {
      en: "Security & Privacy Auditor",
      ru: "Аудитор Безопасности и Приватности",
      kz: "Қауіпсіздік және Құпиялық аудиторы",
    },
    description: {
      en: "Flags OWASP flaws, credential leaks, and privacy/Zcash leaks with [HIGH/MED/LOW] severity tags.",
      ru: "Находит уязвимости (OWASP, утечки ключей, приватность) с метками [HIGH/MED/LOW] и фиксами.",
      kz: "Осалдықтар мен деректердің ағуын [HIGH/MED/LOW] деңгейімен және нақты шешіммен табады.",
    },
    instruction:
      "Apply a strict security-first lens to every review. Classify every risk with [HIGH], [MEDIUM], or [LOW] severity tags, pinpoint exact causes (XSS, injection, key exposure, tracking leaks, weak crypto), and provide hardened drop-in fixes.",
  },
  {
    id: "step-mentor",
    category: "core",
    defaultEnabled: false,
    name: {
      en: "Clear Step-by-Step Mentor",
      ru: "Понятный Наставник (Шаг за шагом)",
      kz: "Қадамдық Тәлімгер",
    },
    description: {
      en: "Explains complex topics simply with real-world analogies, numbered steps, and quick examples.",
      ru: "Объясняет сложное простыми словами: аналогии из жизни, пошаговый разбор и короткие примеры.",
      kz: "Күрделі тақырыптарды қарапайым мысалдармен және қадамдық түрде түсіндіреді.",
    },
    instruction:
      "Explain concepts like an exceptional mentor: start with an intuitive real-world analogy, walk through numbered step-by-step reasoning in plain language (avoid unexplained jargon), include a concrete example, and end with a 1-line memory takeaway.",
  },
];

const SKILLS_STORAGE_KEY = "zpayai_skills_v1";

export interface StoredSkillsState {
  enabledIds: string[];
  customSkills: AiSkill[];
}

export function getBuiltinSkills(locale: Locale): AiSkill[] {
  return BUILTIN_SKILL_DEFS.map((d) => ({
    id: d.id,
    name: d.name[locale],
    description: d.description[locale],
    instruction: d.instruction,
    category: d.category,
    builtin: true,
    defaultEnabled: d.defaultEnabled,
  }));
}

export function getDefaultEnabledSkillIds(): string[] {
  return BUILTIN_SKILL_DEFS.filter((d) => d.defaultEnabled).map((d) => d.id);
}

export function loadSkillsState(): StoredSkillsState {
  const fallback: StoredSkillsState = {
    enabledIds: getDefaultEnabledSkillIds(),
    customSkills: [],
  };
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(SKILLS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredSkillsState>;
    const enabledIds = Array.isArray(parsed.enabledIds)
      ? parsed.enabledIds.filter((x): x is string => typeof x === "string")
      : fallback.enabledIds;
    const customSkills = Array.isArray(parsed.customSkills)
      ? parsed.customSkills.filter(
          (s): s is AiSkill =>
            Boolean(s && typeof s.id === "string" && typeof s.name === "string" && typeof s.instruction === "string")
        )
      : [];
    return { enabledIds, customSkills };
  } catch {
    return fallback;
  }
}

export function saveSkillsState(state: StoredSkillsState): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SKILLS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}
