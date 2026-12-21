import { Locale, pickLocale } from "@/lib/i18n/translations";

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
      es: "Claro y estructurado",
      zh: "清晰结构化输出",
      de: "Klar & strukturiert",
      fr: "Clair et structuré",
      tr: "Net ve Yapılandırılmış",
    },
    description: {
      en: "Eliminates raw filler: leads with the direct answer, clean headings, bullets, and concrete next steps.",
      ru: "Убирает «сырость» и воду: сразу главный ответ, чёткие заголовки, списки и практичный итог.",
      kz: "Бос сөзді алып тастайды: бірден нақты жауап, айқын тақырыптар және практикалық қорытынды.",
      es: "Sin relleno: va directo al punto con títulos claros, viñetas y próximos pasos concretos.",
      zh: "去除冗余客套：开篇直给结论，配清晰标题、要点列表与可执行建议。",
      de: "Ohne Fülltext: startet mit der direkten Antwort, klaren Überschriften und konkreten Schritten.",
      fr: "Sans superflu : réponse directe en tête, titres nets, puces et prochaines étapes concrètes.",
      tr: "Gereksiz dolgu yok: doğrudan yanıt, net başlıklar, maddeler ve somut adımlar.",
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
      es: "Arquitecto Full-Stack Senior",
      zh: "资深全栈架构师",
      de: "Senior Full-Stack-Architekt",
      fr: "Architecte Full-Stack Senior",
      tr: "Kıdemli Full-Stack Mimar",
    },
    description: {
      en: "Production-grade code with edge-case handling, zero placeholders, clean UX, and runnable files.",
      ru: "Продакшен-код без заглушек и TODO, обработка граничных случаев и чистая архитектура.",
      kz: "Бос орынсыз дайын продакшен-код, қателерді өңдеу және таза архитектура.",
      es: "Código de producción completo sin TODOs, manejo de errores y arquitectura limpia.",
      zh: "生产级完整代码，无占位符，妥善处理边界情况并兼顾界面与架构质量。",
      de: "Produktionsreifer Code ohne Platzhalter, saubere Fehlerbehandlung und klare Architektur.",
      fr: "Code prêt pour la production sans TODO, gestion des cas limites et architecture propre.",
      tr: "Yer tutucu olmadan üretime hazır kod, uç durum kontrolü ve temiz mimari.",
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
      es: "Analista visual de foto y vídeo",
      zh: "图片与视频深度分析",
      de: "Foto- & Video-Tiefenanalyse",
      fr: "Analyste Photo & Vidéo",
      tr: "Fotoğraf ve Video Analisti",
    },
    description: {
      en: "Extracts exact visual details, OCR text, UI/design critiques, and timestamped video breakdowns.",
      ru: "Точный разбор фото и видео: OCR-текст, объекты, ошибки интерфейса, таймкоды и советы.",
      kz: "Фото мен видеоны дәл талдау: OCR мәтін, объектілер, UI қателері және таймкодтар.",
      es: "Extrae detalles visuales exactos, texto OCR, análisis de interfaz y marcas de tiempo en vídeo.",
      zh: "精准提取画面细节、OCR 文字、界面设计问题及带时间戳的视频拆解。",
      de: "Extrahiert präzise Bilddetails, OCR-Text, UI-Kritik und Zeitstempel-Analysen für Videos.",
      fr: "Extrait les détails visuels précis, le texte OCR, les retours UI et le découpage vidéo horodaté.",
      tr: "Görsel ayrıntıları, OCR metinlerini, arayüz hatalarını ve zaman damgalı video özetlerini çıkarır.",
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
      es: "Resumen ejecutivo y plan de acción",
      zh: "高管简报与行动计划",
      de: "Executive Brief & Aktionsplan",
      fr: "Synthèse exécutive et plan d'action",
      tr: "Yönetici Özeti ve Eylem Planı",
    },
    description: {
      en: "Formats every answer strictly as: TL;DR → Key Facts → Pros/Risks Table → 3-Step Action Plan.",
      ru: "Строгий формат ответа: Суть (TL;DR) → Факты → Таблица плюсов/рисков → План из 3 шагов.",
      kz: "Қатаң формат: Түйін (TL;DR) → Фактілер → Тәуекел кестесі → 3 қадамдық жоспар.",
      es: "Estructura fija: Resumen → Datos clave → Tabla de riesgos → Plan de acción en 3 pasos.",
      zh: "严格按格式输出：核心摘要 → 关键事实 → 利弊风险表 → 三步行动计划。",
      de: "Klares Format: Kurzfassung → Kernfakten → Risiko-Tabelle → 3-Schritte-Plan.",
      fr: "Format structuré : Résumé → Faits clés → Tableau risques/atouts → Plan en 3 étapes.",
      tr: "Net şablon: Özet → Temel Bilgiler → Risk Tablosu → 3 Adımlı Eylem Planı.",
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
      es: "Auditor de seguridad y privacidad",
      zh: "安全与隐私审计专家",
      de: "Sicherheits- & Datenschutz-Auditor",
      fr: "Auditeur Sécurité & Vie Privée",
      tr: "Güvenlik ve Gizlilik Denetçisi",
    },
    description: {
      en: "Flags OWASP flaws, credential leaks, and privacy/Zcash leaks with [HIGH/MED/LOW] severity tags.",
      ru: "Находит уязвимости (OWASP, утечки ключей, приватность) с метками [HIGH/MED/LOW] и фиксами.",
      kz: "Осалдықтар мен деректердің ағуын [HIGH/MED/LOW] деңгейімен және нақты шешіммен табады.",
      es: "Detecta fallos OWASP, fugas de claves y riesgos de privacidad con niveles [HIGH/MED/LOW].",
      zh: "标记 OWASP 漏洞、密钥泄露和隐私风险，按 [HIGH/MED/LOW] 分级并给出修复代码。",
      de: "Findet OWASP-Lücken, Schlüssel-Leaks und Datenschutzrisiken mit [HIGH/MED/LOW]-Stufen.",
      fr: "Détecte les failles OWASP, fuites de clés et risques de confidentialité avec niveaux [HIGH/MED/LOW].",
      tr: "OWASP açıklarını, anahtar sızıntılarını ve gizlilik risklerini [HIGH/MED/LOW] etiketleriyle işaretler.",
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
      es: "Mentor paso a paso",
      zh: "循序渐进导师",
      de: "Schritt-für-Schritt-Mentor",
      fr: "Mentor étape par étape",
      tr: "Adım Adım Mentor",
    },
    description: {
      en: "Explains complex topics simply with real-world analogies, numbered steps, and quick examples.",
      ru: "Объясняет сложное простыми словами: аналогии из жизни, пошаговый разбор и короткие примеры.",
      kz: "Күрделі тақырыптарды қарапайым мысалдармен және қадамдық түрде түсіндіреді.",
      es: "Explica temas complejos de forma sencilla con analogías reales, pasos numerados y ejemplos.",
      zh: "用生活类比、分步拆解和简明示例，把复杂概念讲得通俗易懂。",
      de: "Erklärt komplexe Themen einfach mit Alltagsvergleichen, nummerierten Schritten und Beispielen.",
      fr: "Explique les sujets complexes simplement avec des analogies concrètes, étapes numérotées et exemples.",
      tr: "Karmaşık konuları günlük hayattan benzetmeler, numaralı adımlar ve kısa örneklerle açıklar.",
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
    name: pickLocale(d.name, locale),
    description: pickLocale(d.description, locale),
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
