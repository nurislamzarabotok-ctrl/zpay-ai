"use client";

import React, { useState } from "react";
import {
  Check,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Locale } from "@/lib/i18n/translations";
import {
  ACCENT_PRESETS,
  AmbientMotionMode,
  ContrastMode,
  DEFAULT_SETTINGS,
  FontPreference,
  isValidHexColor,
  STYLE_PRESETS,
  ThemePreference,
  ZPaySettings,
} from "@/lib/settings/store";

interface StylingModalProps {
  open: boolean;
  locale: Locale;
  settings: ZPaySettings;
  onUpdateSettings: (patch: Partial<ZPaySettings>) => void;
  onResetStyling: () => void;
  onClose: () => void;
}

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    reset: string;
    themeLabel: string;
    contrastLabel: string;
    contrastDefault: string;
    contrastStrong: string;
    presetsTitle: string;
    customColorsTitle: string;
    bgColor: string;
    fgColor: string;
    accentColor: string;
    autoLabel: string;
    typographyTitle: string;
    fontLabel: string;
    fontSizeLabel: string;
    motionTitle: string;
    ambientLabel: string;
    ambientDesc: string;
    ambientOff: string;
    ambientSubtle: string;
    ambientVivid: string;
    smoothLabel: string;
    smoothDesc: string;
    done: string;
  }
> = {
  en: {
    title: "Styling Studio",
    subtitle: "Customize colors, typography, and reactive motion live.",
    reset: "Reset",
    themeLabel: "Theme",
    contrastLabel: "Contrast",
    contrastDefault: "Default",
    contrastStrong: "Strong",
    presetsTitle: "Color presets",
    customColorsTitle: "Custom palette",
    bgColor: "Background",
    fgColor: "Text",
    accentColor: "Accent",
    autoLabel: "Auto",
    typographyTitle: "Typography",
    fontLabel: "Font family",
    fontSizeLabel: "Text size",
    motionTitle: "Motion & background",
    ambientLabel: "Interactive background",
    ambientDesc: "Reacts to cursor, swipe, and AI thinking state.",
    ambientOff: "Off",
    ambientSubtle: "Subtle",
    ambientVivid: "Vivid",
    smoothLabel: "Smooth UI animations",
    smoothDesc: "Transitions for tabs, panels, modals, and buttons.",
    done: "Done",
  },
  ru: {
    title: "Стайлинг",
    subtitle: "Настройте цвета, шрифт и живую анимацию фона в реальном времени.",
    reset: "Сбросить",
    themeLabel: "Тема",
    contrastLabel: "Контраст",
    contrastDefault: "Обычный",
    contrastStrong: "Усиленный",
    presetsTitle: "Готовые палитры",
    customColorsTitle: "Свои цвета",
    bgColor: "Фон",
    fgColor: "Текст",
    accentColor: "Акцент",
    autoLabel: "Авто",
    typographyTitle: "Типографика",
    fontLabel: "Шрифт",
    fontSizeLabel: "Размер текста",
    motionTitle: "Анимации и фон",
    ambientLabel: "Живой фон",
    ambientDesc: "Реагирует на курсор, свайп и размышление ИИ перед ответом.",
    ambientOff: "Выкл",
    ambientSubtle: "Мягкий",
    ambientVivid: "Яркий",
    smoothLabel: "Плавные анимации интерфейса",
    smoothDesc: "Переходы вкладок, панелей, окон и кнопок.",
    done: "Готово",
  },
  kz: {
    title: "Стильдеу",
    subtitle: "Түстерді, қаріпті және жанды фон анимациясын бірден баптаңыз.",
    reset: "Қалпына келтіру",
    themeLabel: "Тақырып",
    contrastLabel: "Контраст",
    contrastDefault: "Қалыпты",
    contrastStrong: "Күшейтілген",
    presetsTitle: "Дайын палитралар",
    customColorsTitle: "Жеке түстер",
    bgColor: "Артқы фон",
    fgColor: "Мәтін",
    accentColor: "Акцент",
    autoLabel: "Авто",
    typographyTitle: "Типографика",
    fontLabel: "Қаріп түрі",
    fontSizeLabel: "Мәтін өлшемі",
    motionTitle: "Анимация және фон",
    ambientLabel: "Интерактивті фон",
    ambientDesc: "Курсорға, свайпқа және ЖИ ойлану сәтіне жауап береді.",
    ambientOff: "Өшіру",
    ambientSubtle: "Жұмсақ",
    ambientVivid: "Қанық",
    smoothLabel: "Бірқалыпты интерфейс анимациясы",
    smoothDesc: "Қойынды, панель, терезе және батырма ауысулары.",
    done: "Дайын",
  },
  es: {
    title: "Estudio de estilo",
    subtitle: "Personaliza colores, tipografía y animaciones en tiempo real.",
    reset: "Restablecer",
    themeLabel: "Tema",
    contrastLabel: "Contraste",
    contrastDefault: "Normal",
    contrastStrong: "Alto",
    presetsTitle: "Paletas predefinidas",
    customColorsTitle: "Paleta personalizada",
    bgColor: "Fondo",
    fgColor: "Texto",
    accentColor: "Acento",
    autoLabel: "Auto",
    typographyTitle: "Tipografía",
    fontLabel: "Fuente",
    fontSizeLabel: "Tamaño de texto",
    motionTitle: "Movimiento y fondo",
    ambientLabel: "Fondo interactivo",
    ambientDesc: "Reacciona al cursor, gestos y al estado de pensamiento de la IA.",
    ambientOff: "No",
    ambientSubtle: "Suave",
    ambientVivid: "Vivo",
    smoothLabel: "Animaciones suaves",
    smoothDesc: "Transiciones fluidas para pestañas, paneles y ventanas.",
    done: "Listo",
  },
  zh: {
    title: "视觉风格",
    subtitle: "实时自定义配色、字体与动态背景效果。",
    reset: "重置",
    themeLabel: "主题",
    contrastLabel: "对比度",
    contrastDefault: "默认",
    contrastStrong: "高对比",
    presetsTitle: "精选配色",
    customColorsTitle: "自定义配色",
    bgColor: "背景色",
    fgColor: "文字色",
    accentColor: "强调色",
    autoLabel: "自动",
    typographyTitle: "排版",
    fontLabel: "字体",
    fontSizeLabel: "字号",
    motionTitle: "动效与背景",
    ambientLabel: "交互式背景",
    ambientDesc: "响应鼠标移动、滑动以及 AI 思考状态。",
    ambientOff: "关闭",
    ambientSubtle: "柔和",
    ambientVivid: "鲜明",
    smoothLabel: "流畅界面动画",
    smoothDesc: "标签页、面板、弹窗和按钮的平滑过渡。",
    done: "完成",
  },
  de: {
    title: "Design-Studio",
    subtitle: "Passe Farben, Schriftart und Live-Hintergrundbewegung sofort an.",
    reset: "Zurücksetzen",
    themeLabel: "Design",
    contrastLabel: "Kontrast",
    contrastDefault: "Standard",
    contrastStrong: "Stark",
    presetsTitle: "Farbpaletten",
    customColorsTitle: "Eigene Farben",
    bgColor: "Hintergrund",
    fgColor: "Text",
    accentColor: "Akzent",
    autoLabel: "Auto",
    typographyTitle: "Typografie",
    fontLabel: "Schriftart",
    fontSizeLabel: "Textgröße",
    motionTitle: "Bewegung & Hintergrund",
    ambientLabel: "Interaktiver Hintergrund",
    ambientDesc: "Reagiert auf Mauszeiger, Gesten und KI-Denkphase.",
    ambientOff: "Aus",
    ambientSubtle: "Dezent",
    ambientVivid: "Lebhaft",
    smoothLabel: "Sanfte UI-Animationen",
    smoothDesc: "Übergänge für Tabs, Panels, Dialoge und Buttons.",
    done: "Fertig",
  },
  fr: {
    title: "Studio de style",
    subtitle: "Personnalisez les couleurs, la police et le fond animé en direct.",
    reset: "Réinitialiser",
    themeLabel: "Thème",
    contrastLabel: "Contraste",
    contrastDefault: "Standard",
    contrastStrong: "Renforcé",
    presetsTitle: "Palettes prêtes",
    customColorsTitle: "Palette personnalisée",
    bgColor: "Arrière-plan",
    fgColor: "Texte",
    accentColor: "Accent",
    autoLabel: "Auto",
    typographyTitle: "Typographie",
    fontLabel: "Police",
    fontSizeLabel: "Taille du texte",
    motionTitle: "Mouvement et fond",
    ambientLabel: "Fond interactif",
    ambientDesc: "Réagit au curseur, aux gestes et à la réflexion de l'IA.",
    ambientOff: "Désactivé",
    ambientSubtle: "Subtil",
    ambientVivid: "Dynamique",
    smoothLabel: "Animations fluides",
    smoothDesc: "Transitions pour onglets, panneaux, fenêtres et boutons.",
    done: "Terminé",
  },
  tr: {
    title: "Stil Stüdyosu",
    subtitle: "Renkleri, yazı tipini ve canlı arka plan hareketini anında özelleştirin.",
    reset: "Sıfırla",
    themeLabel: "Tema",
    contrastLabel: "Kontrast",
    contrastDefault: "Varsayılan",
    contrastStrong: "Güçlü",
    presetsTitle: "Renk paletleri",
    customColorsTitle: "Özel palet",
    bgColor: "Arka plan",
    fgColor: "Metin",
    accentColor: "Vurgu",
    autoLabel: "Otomatik",
    typographyTitle: "Tipografi",
    fontLabel: "Yazı tipi",
    fontSizeLabel: "Metin boyutu",
    motionTitle: "Hareket ve arka plan",
    ambientLabel: "Etkileşimli arka plan",
    ambientDesc: "İmleç hareketine, kaydırmaya ve YZ düşünme durumuna tepki verir.",
    ambientOff: "Kapalı",
    ambientSubtle: "Hafif",
    ambientVivid: "Canlı",
    smoothLabel: "Akıcı arayüz animasyonları",
    smoothDesc: "Sekmeler, paneller, pencereler ve düğmeler için geçişler.",
    done: "Tamam",
  },
};

export function StylingModal({
  open,
  locale,
  settings,
  onUpdateSettings,
  onResetStyling,
  onClose,
}: StylingModalProps) {
  const c = COPY[locale];
  const [bgInput, setBgInput] = useState(settings.customBg);
  const [fgInput, setFgInput] = useState(settings.customFg);
  const [accentInput, setAccentInput] = useState(settings.accentColor);
  const [closing, setClosing] = useState(false);

  if (!open && !closing) return null;

  const requestClose = () => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 180);
  };

  const effectiveBg = isValidHexColor(settings.customBg)
    ? settings.customBg
    : settings.theme === "dark"
      ? "#111110"
      : "#F7F6F2";

  const effectiveFg = isValidHexColor(settings.customFg)
    ? settings.customFg
    : settings.theme === "dark"
      ? "#F4F3EE"
      : "#141413";

  const applyPreset = (presetId: string) => {
    const p = STYLE_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    const isDefaultLight = p.id === "warm-paper";
    const isDefaultDark = p.id === "obsidian-gold";
    const nextBg = isDefaultLight || isDefaultDark ? "" : p.bg;
    const nextFg = isDefaultLight || isDefaultDark ? "" : p.fg;
    setBgInput(nextBg);
    setFgInput(nextFg);
    setAccentInput(p.accent);
    onUpdateSettings({
      stylePreset: p.id,
      theme: p.theme,
      customBg: nextBg,
      customFg: nextFg,
      accentColor: p.accent,
    });
  };

  const handleHexChange = (
    field: "customBg" | "customFg" | "accentColor",
    raw: string
  ) => {
    const clean = raw.startsWith("#") ? raw : raw ? `#${raw}` : "";
    if (field === "customBg") setBgInput(clean);
    if (field === "customFg") setFgInput(clean);
    if (field === "accentColor") setAccentInput(clean);

    if (clean === "" && field !== "accentColor") {
      onUpdateSettings({ [field]: "", stylePreset: "custom" });
    } else if (isValidHexColor(clean)) {
      onUpdateSettings({ [field]: clean.toUpperCase(), stylePreset: "custom" });
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-black/25 backdrop-blur-[2px] transition-opacity duration-200 ${
        closing ? "opacity-0" : "animate-backdrop opacity-100"
      }`}
      onClick={requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        onClick={(e) => e.stopPropagation()}
        className={`theme-surface flex h-[100dvh] w-full max-w-[420px] flex-col border-l border-[var(--border-main)] bg-[var(--bg-card)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl transition-all duration-200 ease-out ${
          closing ? "translate-x-8 opacity-0" : "animate-drawer-right translate-x-0 opacity-100"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-main)] px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)]">{c.title}</h2>
              <p className="text-[11.5px] text-[var(--text-secondary)]">{c.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => {
                setBgInput("");
                setFgInput("");
                setAccentInput(DEFAULT_SETTINGS.accentColor);
                onResetStyling();
              }}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3 w-3" />
              {c.reset}
            </button>
            <button
              onClick={requestClose}
              aria-label="Close"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Theme + Contrast */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/55 px-3.5 py-2.5">
              <span className="text-[13px] font-medium text-[var(--text-primary)]">
                {c.themeLabel}
              </span>
              <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5">
                {(
                  [
                    { id: "system", icon: Monitor },
                    { id: "light", icon: Sun },
                    { id: "dark", icon: Moon },
                  ] as Array<{ id: ThemePreference; icon: typeof Sun }>
                ).map(({ id, icon: Icon }) => (
                  <button
                    key={id}
                    onClick={() => {
                      setBgInput("");
                      setFgInput("");
                      onUpdateSettings({
                        theme: id,
                        customBg: "",
                        customFg: "",
                        stylePreset: id === "dark" ? "obsidian-gold" : "warm-paper",
                      });
                    }}
                    className={`flex h-7 w-9 items-center justify-center rounded-full transition ${
                      settings.theme === id && !settings.customBg
                        ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/55 px-3.5 py-2.5">
              <span className="text-[13px] font-medium text-[var(--text-primary)]">
                {c.contrastLabel}
              </span>
              <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                {(["default", "strong"] as ContrastMode[]).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => onUpdateSettings({ contrast: mode })}
                    className={`rounded-full px-3 py-1 font-medium transition ${
                      settings.contrast === mode
                        ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                        : "text-[var(--text-secondary)]"
                    }`}
                  >
                    {mode === "default" ? c.contrastDefault : c.contrastStrong}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Curated Style Presets */}
          <section>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {c.presetsTitle}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {STYLE_PRESETS.map((preset) => {
                const active = settings.stylePreset === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => applyPreset(preset.id)}
                    className={`flex items-center gap-2.5 rounded-2xl border p-2.5 text-left transition ${
                      active
                        ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50"
                        : "border-[var(--border-main)] bg-[var(--bg-subtle)]/40 hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-black/15"
                      style={{ backgroundColor: preset.bg }}
                    >
                      <span
                        className="h-3.5 w-3.5 rounded-full shadow-sm"
                        style={{ backgroundColor: preset.accent }}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12.5px] font-medium text-[var(--text-primary)]">
                        {preset.name[locale]}
                      </div>
                      <div className="font-mono text-[10px] text-[var(--text-muted)]">
                        {preset.accent}
                      </div>
                    </div>
                    {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Color Pickers (Background / Foreground / Accent) */}
          <section>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {c.customColorsTitle}
            </div>
            <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
              {/* Background */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  {c.bgColor}
                </span>
                <div className="flex items-center gap-1.5">
                  <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[var(--border-strong)]">
                    <input
                      type="color"
                      value={effectiveBg}
                      onChange={(e) => handleHexChange("customBg", e.target.value)}
                      className="absolute inset-0 h-10 w-10 -translate-x-1 -translate-y-1 cursor-pointer border-0 p-0"
                    />
                  </label>
                  <input
                    type="text"
                    value={bgInput || effectiveBg}
                    onChange={(e) => handleHexChange("customBg", e.target.value)}
                    maxLength={7}
                    className="w-[82px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[11.5px] uppercase text-[var(--text-primary)] outline-none"
                  />
                  {settings.customBg && (
                    <button
                      onClick={() => handleHexChange("customBg", "")}
                      className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {c.autoLabel}
                    </button>
                  )}
                </div>
              </div>

              {/* Text / Foreground */}
              <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  {c.fgColor}
                </span>
                <div className="flex items-center gap-1.5">
                  <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[var(--border-strong)]">
                    <input
                      type="color"
                      value={effectiveFg}
                      onChange={(e) => handleHexChange("customFg", e.target.value)}
                      className="absolute inset-0 h-10 w-10 -translate-x-1 -translate-y-1 cursor-pointer border-0 p-0"
                    />
                  </label>
                  <input
                    type="text"
                    value={fgInput || effectiveFg}
                    onChange={(e) => handleHexChange("customFg", e.target.value)}
                    maxLength={7}
                    className="w-[82px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[11.5px] uppercase text-[var(--text-primary)] outline-none"
                  />
                  {settings.customFg && (
                    <button
                      onClick={() => handleHexChange("customFg", "")}
                      className="rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1 text-[10.5px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {c.autoLabel}
                    </button>
                  )}
                </div>
              </div>

              {/* Accent */}
              <div className="space-y-2.5 px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-medium text-[var(--text-primary)]">
                    {c.accentColor}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="relative flex h-7 w-7 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[var(--border-strong)]">
                      <input
                        type="color"
                        value={
                          isValidHexColor(settings.accentColor)
                            ? settings.accentColor
                            : DEFAULT_SETTINGS.accentColor
                        }
                        onChange={(e) => handleHexChange("accentColor", e.target.value)}
                        className="absolute inset-0 h-10 w-10 -translate-x-1 -translate-y-1 cursor-pointer border-0 p-0"
                      />
                    </label>
                    <input
                      type="text"
                      value={accentInput || settings.accentColor}
                      onChange={(e) => handleHexChange("accentColor", e.target.value)}
                      maxLength={7}
                      className="w-[82px] rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1 font-mono text-[11.5px] uppercase text-[var(--text-primary)] outline-none"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {ACCENT_PRESETS.map((item) => {
                    const active =
                      settings.accentColor.toUpperCase() === item.hex.toUpperCase();
                    return (
                      <button
                        key={item.hex}
                        onClick={() => handleHexChange("accentColor", item.hex)}
                        title={item.name}
                        className={`flex h-6 w-6 items-center justify-center rounded-full border-2 transition ${
                          active
                            ? "scale-110 border-[var(--text-primary)]"
                            : "border-transparent hover:scale-105"
                        }`}
                        style={{ backgroundColor: item.hex }}
                      >
                        {active && <Check className="h-3 w-3 text-white drop-shadow" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Typography */}
          <section>
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {c.typographyTitle}
            </div>
            <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  {c.fontLabel}
                </span>
                <select
                  value={settings.font}
                  onChange={(e) =>
                    onUpdateSettings({ font: e.target.value as FontPreference })
                  }
                  className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none"
                >
                  <option value="jakarta">Plus Jakarta Sans</option>
                  <option value="system">System UI</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">JetBrains Mono</option>
                </select>
              </div>
              <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="text-[13px] font-medium text-[var(--text-primary)]">
                  {c.fontSizeLabel}
                </span>
                <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                  {[13, 14, 15, 16].map((sz) => (
                    <button
                      key={sz}
                      onClick={() => onUpdateSettings({ fontSize: sz })}
                      className={`rounded-full px-2.5 py-1 font-medium transition ${
                        settings.fontSize === sz
                          ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {sz}px
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Live Motion & Ambient Aura */}
          <section>
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Sparkles className="h-3 w-3 text-[var(--accent-gold)]" />
              {c.motionTitle}
            </div>
            <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
              <div className="space-y-2 px-3.5 py-3">
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">
                    {c.ambientLabel}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">
                    {c.ambientDesc}
                  </div>
                </div>
                <div className="grid grid-cols-3 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                  {(
                    [
                      { id: "off", label: c.ambientOff },
                      { id: "subtle", label: c.ambientSubtle },
                      { id: "vivid", label: c.ambientVivid },
                    ] as Array<{ id: AmbientMotionMode; label: string }>
                  ).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => onUpdateSettings({ ambientMotion: item.id })}
                      className={`rounded-full py-1 font-medium transition ${
                        settings.ambientMotion === item.id
                          ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-3">
                <div>
                  <div className="text-[13px] font-medium text-[var(--text-primary)]">
                    {c.smoothLabel}
                  </div>
                  <div className="text-[11.5px] text-[var(--text-secondary)]">
                    {c.smoothDesc}
                  </div>
                </div>
                <button
                  role="switch"
                  aria-checked={settings.smoothAnimations}
                  onClick={() =>
                    onUpdateSettings({ smoothAnimations: !settings.smoothAnimations })
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                    settings.smoothAnimations
                      ? "bg-[var(--accent-gold)]"
                      : "bg-[var(--border-strong)]"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      settings.smoothAnimations ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border-main)] px-5 py-3">
          <button
            onClick={requestClose}
            className="w-full rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13px] font-semibold text-[var(--btn-primary-fg)]"
          >
            {c.done}
          </button>
        </div>
      </div>
    </div>
  );
}
