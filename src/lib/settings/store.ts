export type ThemePreference = "system" | "light" | "dark";
export type ContrastMode = "default" | "strong";
export type FontPreference = "jakarta" | "system" | "serif" | "mono";
export type ConversationStepsMode = "default" | "verbose";
export type DefaultChatPrivacy = "private" | "saved";
export type InterfaceLayout = "standard" | "pro";
export type SendShortcutMode = "enter" | "ctrl_enter";
export type SearchEnginePreference = "duckduckgo" | "youtube" | "wikipedia" | "overpay";
export type AmbientMotionMode = "off" | "subtle" | "vivid";
export type ReasoningLevel = "low" | "medium" | "high";

export interface ZPaySettings {
  // General & Behavior
  interfaceLayout: InterfaceLayout;
  sendShortcut: SendShortcutMode;
  autoFocusInput: boolean;
  keyboardShortcutsEnabled: boolean;
  conversationSteps: ConversationStepsMode;
  defaultChatPrivacy: DefaultChatPrivacy;
  defaultModel: string;
  reasoningLevel: ReasoningLevel;

  // Payments & Agent
  spendSessionCapCents: number;
  defaultNetwork: "testnet_sandbox" | "overpay_zec_load";
  autoAmazonMode: boolean;

  // Optional Direct High-Limit BYOK Keys (kept strictly in local browser storage, never stored on server)
  byokGeminiKey: string;
  byokOpenRouterKey: string;

  // Private Browser & Layout Sizes
  searchEngine: SearchEnginePreference;
  browserDefaultView: "reader" | "iframe";
  sidebarWidth: number; // 210..340
  browserWidth: number; // 340..780

  // Styling & Visuals
  theme: ThemePreference;
  contrast: ContrastMode;
  stylePreset: string;
  customBg: string; // "" = theme default, or "#RRGGBB"
  customFg: string; // "" = theme default, or "#RRGGBB"
  accentColor: string;
  font: FontPreference;
  fontSize: number; // 13 | 14 | 15 | 16
  ambientMotion: AmbientMotionMode;
  smoothAnimations: boolean;
}

export const DEFAULT_SETTINGS: ZPaySettings = {
  interfaceLayout: "standard",
  sendShortcut: "enter",
  autoFocusInput: true,
  keyboardShortcutsEnabled: true,
  conversationSteps: "default",
  defaultChatPrivacy: "saved",
  defaultModel: "auto",
  reasoningLevel: "medium",

  spendSessionCapCents: 100,
  defaultNetwork: "testnet_sandbox",
  autoAmazonMode: false,

  byokGeminiKey: "",
  byokOpenRouterKey: "",

  searchEngine: "duckduckgo",
  browserDefaultView: "reader",
  sidebarWidth: 256,
  browserWidth: 460,

  theme: "light",
  contrast: "default",
  stylePreset: "warm-paper",
  customBg: "",
  customFg: "",
  accentColor: "#C9972B",
  font: "jakarta",
  fontSize: 14,
  ambientMotion: "subtle",
  smoothAnimations: true,
};

export interface StylePresetDefinition {
  id: string;
  name: Record<"en" | "ru" | "kz" | "es" | "zh" | "de" | "fr" | "tr", string>;
  theme: "light" | "dark";
  bg: string;
  fg: string;
  accent: string;
}

export const STYLE_PRESETS: StylePresetDefinition[] = [
  {
    id: "warm-paper",
    name: { en: "Warm Paper", ru: "Тёплая бумага", kz: "Жылы қағаз", es: "Papel cálido", zh: "暖白纸张", de: "Warmes Papier", fr: "Papier chaud", tr: "Sıcak Kağıt" },
    theme: "light",
    bg: "#F7F6F2",
    fg: "#141413",
    accent: "#C9972B",
  },
  {
    id: "pure-white",
    name: { en: "Pure White", ru: "Чистый белый", kz: "Таза ақ", es: "Blanco puro", zh: "纯净纯白", de: "Reinweiß", fr: "Blanc pur", tr: "Saf Beyaz" },
    theme: "light",
    bg: "#FFFFFF",
    fg: "#111111",
    accent: "#2F71E3",
  },
  {
    id: "mint-editorial",
    name: { en: "Sage & Emerald", ru: "Шалфей и изумруд", kz: "Зүбаржат ашық", es: "Salvia y esmeralda", zh: "鼠尾草与翠绿", de: "Salbei & Smaragd", fr: "Sauge & Émeraude", tr: "Adaçayı ve Zümrüt" },
    theme: "light",
    bg: "#F3F7F4",
    fg: "#111A14",
    accent: "#15803D",
  },
  {
    id: "obsidian-gold",
    name: { en: "Obsidian Gold", ru: "Обсидиан и золото", kz: "Обсидиан алтын", es: "Obsidiana y oro", zh: "黑曜石金", de: "Obsidian-Gold", fr: "Obsidienne & Or", tr: "Obsidyen Altın" },
    theme: "dark",
    bg: "#111110",
    fg: "#F4F3EE",
    accent: "#E5B84B",
  },
  {
    id: "midnight-cobalt",
    name: { en: "Midnight Cobalt", ru: "Полночный кобальт", kz: "Түнгі кобальт", es: "Cobalto medianoche", zh: "午夜钴蓝", de: "Mitternachts-Kobalt", fr: "Cobalt minuit", tr: "Gece Kobalt" },
    theme: "dark",
    bg: "#0B0F17",
    fg: "#F1F5F9",
    accent: "#3B82F6",
  },
  {
    id: "pure-black",
    name: { en: "OLED Black", ru: "Глубокий чёрный", kz: "Қанық қара", es: "Negro OLED", zh: "纯粹黑", de: "OLED-Schwarz", fr: "Noir OLED", tr: "OLED Siyah" },
    theme: "dark",
    bg: "#000000",
    fg: "#FFFFFF",
    accent: "#C83E62",
  },
];

export const ACCENT_PRESETS = [
  { name: "Zcash Gold", hex: "#C9972B" },
  { name: "Cobalt", hex: "#2F71E3" },
  { name: "Emerald", hex: "#15803D" },
  { name: "Rose", hex: "#C83E62" },
  { name: "Violet", hex: "#7C3AED" },
  { name: "Graphite", hex: "#1F2937" },
] as const;

const SETTINGS_STORAGE_KEY = "zpayai_settings_v2";

export function isValidHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  if (!a || !b) return hexA;
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r * (1 - w) + b.r * w,
    a.g * (1 - w) + b.g * w,
    a.b * (1 - w) + b.b * w
  );
}

export function relativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0.5;
  const toLinear = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(rgb.r) + 0.7152 * toLinear(rgb.g) + 0.0722 * toLinear(rgb.b);
}

export function getContrastForeground(bgHex: string): "#FFFFFF" | "#111110" {
  return relativeLuminance(bgHex) > 0.42 ? "#111110" : "#FFFFFF";
}

export function loadSettings(): ZPaySettings {
  try {
    const raw =
      localStorage.getItem(SETTINGS_STORAGE_KEY) ||
      localStorage.getItem("zpayai_settings_v1");
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<ZPaySettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      sidebarWidth: Math.max(210, Math.min(340, Number(parsed.sidebarWidth) || DEFAULT_SETTINGS.sidebarWidth)),
      browserWidth: Math.max(340, Math.min(780, Number(parsed.browserWidth) || DEFAULT_SETTINGS.browserWidth)),
      fontSize: [13, 14, 15, 16].includes(Number(parsed.fontSize))
        ? Number(parsed.fontSize)
        : DEFAULT_SETTINGS.fontSize,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function persistSettings(settings: ZPaySettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

const CUSTOM_SURFACE_VARS = [
  "--bg-app",
  "--bg-sidebar",
  "--bg-card",
  "--bg-subtle",
  "--bg-pill-active",
  "--border-main",
  "--border-strong",
  "--text-primary",
  "--text-secondary",
  "--text-muted",
  "--btn-primary-bg",
  "--btn-primary-fg",
  "--btn-primary-hover",
  "--accent-gold",
  "--accent-gold-fg",
  "--accent-gold-soft",
  "--accent-rgb",
];

export function applySettingsToDocument(settings: ZPaySettings): "light" | "dark" {
  const prefersDark =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;

  let resolvedTheme: "light" | "dark" =
    settings.theme === "system" ? (prefersDark ? "dark" : "light") : settings.theme;

  // If custom background is set, align dark class with its actual luminance so shadows & scrollbars match
  const hasCustomBg = isValidHexColor(settings.customBg);
  if (hasCustomBg) {
    resolvedTheme = relativeLuminance(settings.customBg) < 0.25 ? "dark" : "light";
  }

  const root = document.documentElement;
  root.classList.toggle("dark", resolvedTheme === "dark");
  root.classList.toggle("strong-contrast", settings.contrast === "strong");
  root.classList.toggle("reduced-motion", !settings.smoothAnimations);

  // Clear previously injected custom surface vars first so defaults always take over cleanly
  for (const v of CUSTOM_SURFACE_VARS) {
    root.style.removeProperty(v);
  }

  // Apply custom background and derive harmonious sidebar, card, subtle, and border shades
  if (hasCustomBg) {
    const bg = settings.customBg;
    const isDarkBg = relativeLuminance(bg) < 0.25;
    const toward = isDarkBg ? "#FFFFFF" : "#000000";
    const cardTarget = isDarkBg ? mixHex(bg, "#FFFFFF", 0.06) : mixHex(bg, "#FFFFFF", 0.72);
    const sidebarTarget = isDarkBg ? mixHex(bg, "#FFFFFF", 0.03) : mixHex(bg, "#000000", 0.025);
    const subtleTarget = isDarkBg ? mixHex(bg, "#FFFFFF", 0.09) : mixHex(bg, "#000000", 0.04);
    const borderMain = mixHex(bg, toward, settings.contrast === "strong" ? 0.28 : 0.13);
    const borderStrong = mixHex(bg, toward, settings.contrast === "strong" ? 0.45 : 0.24);

    root.style.setProperty("--bg-app", bg);
    root.style.setProperty("--bg-sidebar", sidebarTarget);
    root.style.setProperty("--bg-card", cardTarget);
    root.style.setProperty("--bg-subtle", subtleTarget);
    root.style.setProperty("--bg-pill-active", isDarkBg ? mixHex(bg, "#FFFFFF", 0.13) : "#FFFFFF");
    root.style.setProperty("--border-main", borderMain);
    root.style.setProperty("--border-strong", borderStrong);
  }

  // Apply custom foreground (text) color and derive secondary/muted tones
  if (isValidHexColor(settings.customFg)) {
    const fg = settings.customFg;
    const baseBg = hasCustomBg ? settings.customBg : resolvedTheme === "dark" ? "#111110" : "#F7F6F2";
    root.style.setProperty("--text-primary", fg);
    root.style.setProperty("--text-secondary", mixHex(fg, baseBg, settings.contrast === "strong" ? 0.2 : 0.34));
    root.style.setProperty("--text-muted", mixHex(fg, baseBg, 0.52));
  }

  // Apply Accent color properly across accents, focus rings, RGB canvas, and primary highlights
  const accent = isValidHexColor(settings.accentColor) ? settings.accentColor : DEFAULT_SETTINGS.accentColor;
  const accentFg = getContrastForeground(accent);
  const accentRgb = hexToRgb(accent);
  const baseBgForSoft = hasCustomBg ? settings.customBg : resolvedTheme === "dark" ? "#111110" : "#F7F6F2";
  const accentSoft = mixHex(accent, baseBgForSoft, resolvedTheme === "dark" ? 0.76 : 0.84);

  root.style.setProperty("--accent-gold", accent);
  root.style.setProperty("--accent-gold-fg", accentFg);
  root.style.setProperty("--accent-gold-soft", accentSoft);
  if (accentRgb) {
    root.style.setProperty("--accent-rgb", `${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}`);
  }

  // When the user picks a custom vibrant accent (not the default neutral ink), tint active buttons with it so Accent visibly transforms the UI
  const isCustomVibrantAccent =
    accent.toUpperCase() !== DEFAULT_SETTINGS.accentColor.toUpperCase() &&
    accent.toUpperCase() !== "#E5B84B";
  if (isCustomVibrantAccent) {
    root.style.setProperty("--btn-primary-bg", accent);
    root.style.setProperty("--btn-primary-fg", accentFg);
    root.style.setProperty(
      "--btn-primary-hover",
      mixHex(accent, accentFg === "#FFFFFF" ? "#000000" : "#FFFFFF", 0.14)
    );
  }

  // Typography & responsive font scaling
  root.style.setProperty("--app-font-size", `${settings.fontSize}px`);
  const fontStack =
    settings.font === "system"
      ? 'ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      : settings.font === "serif"
        ? 'var(--font-serif), Georgia, "Times New Roman", serif'
        : settings.font === "mono"
          ? 'var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace'
          : 'var(--font-sans), ui-sans-serif, system-ui, sans-serif';
  root.style.setProperty("--app-font-family", fontStack);

  return resolvedTheme;
}
