"use client";

import React, { useRef, useState } from "react";
import { ArrowRight, ChevronUp, Moon, Sun } from "lucide-react";
import { Locale, TRANSLATIONS } from "@/lib/i18n/translations";

interface WelcomeScreenProps {
  locale: Locale;
  theme: "light" | "dark";
  onChangeLocale: (loc: Locale) => void;
  onToggleTheme: (next: "light" | "dark") => void;
  onDismiss: () => void;
}

const LOCALES: Locale[] = ["en", "ru", "kz"];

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

  const triggerDismiss = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      onDismiss();
    }, 300);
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
  const locIdx = LOCALES.indexOf(locale);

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
      style={{
        transform: closing
          ? "translateY(-100%)"
          : dragOffsetY < 0
            ? `translateY(${dragOffsetY}px)`
            : "translateY(0)",
      }}
      className={`theme-surface fixed inset-0 z-50 flex flex-col justify-between bg-[var(--bg-app)] px-5 py-6 text-[var(--text-primary)] transition-all duration-300 ease-out select-none sm:px-8 sm:py-8 ${
        closing ? "opacity-0" : "opacity-100"
      }`}
    >
      {/* Top Controls: Animated Language + Animated Theme + Skip */}
      <div className="mx-auto flex w-full max-w-[780px] items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {/* Animated Language Pill */}
          <div className="relative grid w-[126px] grid-cols-3 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11px] font-semibold">
            <span
              style={{ transform: `translateX(${locIdx * 100}%)` }}
              className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(33.333%-2px)] rounded-full bg-[var(--btn-primary-bg)] transition-transform duration-300 ease-out"
            />
            {LOCALES.map((loc) => (
              <button
                key={loc}
                onClick={() => onChangeLocale(loc)}
                className={`relative z-10 py-1 uppercase transition-colors duration-200 ${
                  locale === loc
                    ? "text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {loc}
              </button>
            ))}
          </div>

          {/* Animated Theme Pill (Zillions-style sun/moon) */}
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

      {/* Center Minimalist Brand Content */}
      <div
        key={`${locale}-${slideIdx}`}
        className="animate-lang-swap mx-auto flex w-full max-w-[540px] flex-col items-center text-center"
      >
        <div className="mb-6 flex h-24 w-24 items-center justify-center overflow-hidden rounded-[26px] border border-[var(--border-main)] bg-white shadow-sm sm:h-28 sm:w-28">
          <img
            src="/brand/zpay-emblem.png"
            alt="ZPayAI Emblem"
            className="h-full w-full object-cover"
          />
        </div>

        <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-[var(--accent-gold)]">
          {activeSlide.tag}
        </span>

        <h1 className="mt-3 text-[34px] font-bold leading-[1.08] tracking-[-0.03em] text-[var(--text-primary)] sm:text-[46px]">
          {activeSlide.title}{" "}
          <span className="font-serif font-normal italic text-[var(--accent-gold)]">
            {activeSlide.accent}
          </span>
        </h1>

        <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)]">
          {activeSlide.body}
        </p>

        {/* Slide Dots */}
        <div className="mt-7 flex items-center gap-2">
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
        className="mx-auto flex flex-col items-center gap-1 text-[12px] text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
      >
        <ChevronUp className="h-4 w-4 animate-bounce text-[var(--accent-gold)]" />
        <span>{t.swipeHint}</span>
      </button>
    </div>
  );
}
