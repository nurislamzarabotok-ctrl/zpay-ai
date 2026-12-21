"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ChevronUp, Globe, Moon, Sun } from "lucide-react";
import { Locale, SUPPORTED_LOCALES, TRANSLATIONS } from "@/lib/i18n/translations";

interface WelcomeScreenProps {
  locale: Locale;
  theme: "light" | "dark";
  onChangeLocale: (loc: Locale) => void;
  onToggleTheme: (next: "light" | "dark") => void;
  onDismiss: () => void;
}

interface DissolveParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  decay: number;
  color: string;
  swirl: number;
}

const LANG_PROMPT: Record<Locale, string> = {
  en: "Choose your language",
  ru: "Выберите язык",
  kz: "Тілді таңдаңыз",
  es: "Elige tu idioma",
  zh: "选择你的语言",
  de: "Wähle deine Sprache",
  fr: "Choisissez votre langue",
  tr: "Dilinizi seçin",
};

export function WelcomeScreen({
  locale,
  theme,
  onChangeLocale,
  onToggleTheme,
  onDismiss,
}: WelcomeScreenProps) {
  const t = TRANSLATIONS[locale].welcome;
  const [slideIdx, setSlideIdx] = useState(0);
  const [closing, setClosing] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const triggerDismiss = () => {
    if (closing) return;
    setClosing(true);

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion || !canvasRef.current) {
      window.setTimeout(() => onDismiss(), 260);
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      window.setTimeout(() => onDismiss(), 260);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const rect = contentRef.current?.getBoundingClientRect() || {
      left: w * 0.25,
      top: h * 0.2,
      width: w * 0.5,
      height: h * 0.55,
    };

    const accent =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--accent-gold")
        .trim() || "#C9972B";
    const fg = theme === "dark" ? "#F5F4F0" : "#18181B";
    const soft = theme === "dark" ? "#F2D27A" : "#D4A64A";
    const palette = [accent, accent, soft, fg];

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const particles: DissolveParticle[] = [];

    // Sample crisp particles across the welcome card + radial halo around emblem
    for (let i = 0; i < 230; i++) {
      const fromCard = i < 185;
      const px = fromCard
        ? rect.left + Math.random() * rect.width
        : cx + (Math.random() - 0.5) * w * 0.72;
      const py = fromCard
        ? rect.top + Math.random() * rect.height
        : cy + (Math.random() - 0.5) * h * 0.65;

      const dx = px - cx;
      const dy = py - cy;
      const dist = Math.max(24, Math.hypot(dx, dy));
      const speed = 1.6 + Math.random() * 4.8;

      particles.push({
        x: px,
        y: py,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 1.4,
        vy: (dy / dist) * speed - (1.8 + Math.random() * 2.8),
        r: 1.2 + Math.random() * 2.3,
        alpha: 0.75 + Math.random() * 0.25,
        decay: 0.015 + Math.random() * 0.014,
        color: palette[i % palette.length],
        swirl: (Math.random() - 0.5) * 0.06,
      });
    }

    const startTime = performance.now();
    const durationMs = 740;

    const frame = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      ctx.clearRect(0, 0, w, h);

      for (const p of particles) {
        p.vx += p.swirl;
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 - 0.035;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha = Math.max(0, p.alpha - p.decay * (1 + progress * 0.6));
        if (p.alpha <= 0.01) continue;

        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 - progress * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        onDismiss();
      }
    };

    rafRef.current = requestAnimationFrame(frame);
  };

  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    const point = "touches" in e ? e.touches[0] : e;
    pointerStart.current = { x: point.clientX, y: point.clientY };
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!pointerStart.current) return;
    const dy = e.touches[0].clientY - pointerStart.current.y;
    if (dy < 0) {
      setDragOffsetY(Math.max(-140, dy * 0.55));
    }
  };

  const handlePointerEnd = (e: React.TouchEvent | React.MouseEvent) => {
    if (!pointerStart.current) return;
    const point = "changedTouches" in e ? e.changedTouches[0] : e;
    const dx = point.clientX - pointerStart.current.x;
    const dy = point.clientY - pointerStart.current.y;
    pointerStart.current = null;
    setDragOffsetY(0);

    if (dy < -65 && Math.abs(dy) > Math.abs(dx)) {
      triggerDismiss();
      return;
    }

    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0) {
        if (slideIdx < t.slides.length - 1) {
          setSlideIdx((s) => s + 1);
        } else {
          triggerDismiss();
        }
      } else if (dx > 0 && slideIdx > 0) {
        setSlideIdx((s) => s - 1);
      }
    }
  };

  const activeSlide = t.slides[slideIdx];
  const isLast = slideIdx === t.slides.length - 1;
  const activeLocaleMeta =
    SUPPORTED_LOCALES.find((l) => l.code === locale) ?? SUPPORTED_LOCALES[0];
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to ZPayAI"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handlePointerEnd}
      onMouseDown={handleTouchStart}
      onMouseUp={handlePointerEnd}
      className={`fixed inset-0 z-50 flex h-[100dvh] flex-col justify-between overflow-y-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] text-[var(--text-primary)] select-none sm:px-8 sm:py-8 ${
        closing ? "pointer-events-none" : ""
      }`}
    >
      {/* Smooth backdrop veil that dissolves into the workspace */}
      <div
        className={`theme-surface pointer-events-none absolute inset-0 bg-[var(--bg-app)] transition-opacity duration-500 ease-out ${
          closing ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Crisp DPR particle dissolve canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 h-full w-full"
      />

      {/* Top Controls: Animated Language + Animated Theme + Skip */}
      <div
        className={`relative z-10 mx-auto flex w-full max-w-[780px] items-center justify-between gap-2 transition-all duration-300 ease-out ${
          closing ? "-translate-y-3 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <div className="relative flex items-center gap-2">
          {/* Compact Language Dropdown Trigger (all 8 languages available on every slide!) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              aria-label="Choose language"
              className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-3 text-[11.5px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--border-strong)]"
            >
              <Globe className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
              <span>{activeLocaleMeta.nativeName}</span>
            </button>
            {langMenuOpen && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="theme-surface animate-modal-enter absolute left-0 top-10 z-40 grid w-[240px] grid-cols-2 gap-1 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-2 shadow-xl"
              >
                {SUPPORTED_LOCALES.map((opt) => {
                  const selected = opt.code === locale;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => {
                        onChangeLocale(opt.code);
                        setLangMenuOpen(false);
                      }}
                      className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-1.5 text-left text-[12px] font-medium transition ${
                        selected
                          ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                          : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <span className="truncate">{opt.nativeName}</span>
                      {selected && <Check className="h-3 w-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Animated Theme Pill */}
          <div className="relative grid w-[64px] grid-cols-2 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5">
            <span
              style={{ transform: theme === "dark" ? "translateX(100%)" : "translateX(0%)" }}
              className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-[var(--accent-gold-soft)] transition-transform duration-300 ease-out"
            />
            <button
              aria-label="Light theme"
              onClick={() => onToggleTheme("light")}
              className="relative z-10 flex h-6 items-center justify-center text-[var(--text-primary)]"
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              aria-label="Dark theme"
              onClick={() => onToggleTheme("dark")}
              className="relative z-10 flex h-6 items-center justify-center text-[var(--text-primary)]"
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <button
          onClick={triggerDismiss}
          className="rounded-full px-3 py-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
        >
          {t.skip}
        </button>
      </div>

      {/* Center Minimalist Brand Content — dissolves cleanly into particles */}
      <div
        ref={contentRef}
        key={`${locale}-${slideIdx}`}
        style={{
          transform: closing
            ? "scale(1.04) translateY(-10px)"
            : dragOffsetY < 0
              ? `translateY(${dragOffsetY}px)`
              : "scale(1) translateY(0)",
        }}
        className={`animate-lang-swap relative z-10 mx-auto flex w-full max-w-[540px] flex-col items-center text-center transition-all duration-350 ease-out ${
          closing ? "opacity-0" : "opacity-100"
        }`}
      >
        <div className="mb-4 flex h-16 w-16 items-center justify-center overflow-hidden rounded-[20px] border border-[var(--border-main)] bg-white shadow-sm sm:mb-6 sm:h-28 sm:w-28 sm:rounded-[26px]">
          <img
            src="/brand/zpay-emblem.png"
            alt="ZPayAI Emblem"
            className="h-full w-full object-cover"
          />
        </div>

        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-gold)] sm:text-[11.5px]">
          {activeSlide.tag}
        </span>

        <h1 className="mt-2.5 text-[27px] font-bold leading-[1.1] tracking-[-0.03em] text-[var(--text-primary)] sm:mt-3 sm:text-[46px]">
          {activeSlide.title}{" "}
          <span className="font-serif font-normal italic text-[var(--accent-gold)]">
            {activeSlide.accent}
          </span>
        </h1>

        <p className="mt-3 max-w-md text-[14px] leading-relaxed text-[var(--text-secondary)] sm:mt-4 sm:text-[15px]">
          {activeSlide.body}
        </p>

        {/* First-time Language Picker Grid right on Slide 1 */}
        {slideIdx === 0 && (
          <div className="mt-4 w-full max-w-[440px] sm:mt-5">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {LANG_PROMPT[locale]}
            </div>
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {SUPPORTED_LOCALES.map((opt) => {
                const selected = opt.code === locale;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    onClick={() => onChangeLocale(opt.code)}
                    className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-[12px] font-semibold transition ${
                      selected
                        ? "border-[var(--accent-gold)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] shadow-xs"
                        : "border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-primary)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span className="truncate">{opt.nativeName}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Slide Dots */}
        <div className="mt-5 flex items-center gap-2 sm:mt-7">
          {t.slides.map((s, idx) => (
            <button
              key={s.tag}
              aria-label={`Slide ${idx + 1}`}
              onClick={() => setSlideIdx(idx)}
              className={`h-2 rounded-full transition-all duration-300 ${
                idx === slideIdx
                  ? "w-7 bg-[var(--text-primary)]"
                  : "w-2 bg-[var(--border-strong)]"
              }`}
            />
          ))}
        </div>

        <div className="mt-7 flex w-full max-w-sm flex-col gap-2.5 sm:flex-row">
          {!isLast && (
            <button
              onClick={() => setSlideIdx((s) => s + 1)}
              className="flex-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-5 py-3 text-[14px] font-medium text-[var(--text-primary)] transition hover:border-[var(--text-primary)]"
            >
              {t.next}
            </button>
          )}
          <button
            onClick={triggerDismiss}
            className="flex flex-1 items-center justify-center gap-2 rounded-full bg-[var(--btn-primary-bg)] px-5 py-3 text-[14px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)]"
          >
            <span>{t.enterCta}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Bottom Swipe Cue */}
      <button
        onClick={triggerDismiss}
        className={`relative z-10 mx-auto flex flex-col items-center gap-1 text-[12px] text-[var(--text-muted)] transition-all duration-300 hover:text-[var(--text-primary)] ${
          closing ? "translate-y-2 opacity-0" : "translate-y-0 opacity-100"
        }`}
      >
        <ChevronUp className="h-4 w-4 animate-bounce text-[var(--accent-gold)]" />
        <span>{t.swipeHint}</span>
      </button>
    </div>
  );
}
