"use client";

import React, { useEffect, useId, useRef, useState } from "react";

interface SplashLoaderProps {
  theme: "light" | "dark";
  accentColor: string;
  onDone: () => void;
}

interface SplashParticle {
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

export function SplashLoader({ theme, accentColor, onDone }: SplashLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const [phase, setPhase] = useState<"loading" | "dissolving">("loading");
  const [progress, setProgress] = useState(14);
  const logoWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    const t0 = window.setTimeout(() => setProgress(62), 140);
    const t1 = window.setTimeout(() => setProgress(100), 780);

    const startDissolveTimer = window.setTimeout(() => {
      setPhase("dissolving");

      const reducedMotion =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");
      if (reducedMotion || !canvas || !ctx) {
        window.setTimeout(() => doneRef.current(), 220);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const rect = logoWrapRef.current?.getBoundingClientRect() || {
        left: w / 2 - 48,
        top: h / 2 - 48,
        width: 96,
        height: 96,
      };

      const style = getComputedStyle(document.documentElement);
      const resolvedAccent =
        style.getPropertyValue("--accent-gold").trim() || accentColor || "#C9972B";
      const fg =
        style.getPropertyValue("--text-primary").trim() ||
        (theme === "dark" ? "#F4F3EE" : "#18181B");
      const silver = theme === "dark" ? "#D4D4D8" : "#9CA3AF";
      const softLight = theme === "dark" ? "#FFFFFF" : "#D6D3CB";
      const palette = [silver, softLight, resolvedAccent, fg, silver];

      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const particles: SplashParticle[] = [];

      // Crisp particles bursting gracefully from the centered monochrome emblem
      for (let i = 0; i < 190; i++) {
        const fromEmblem = i < 145;
        const angle = Math.random() * Math.PI * 2;
        const radius = fromEmblem
          ? Math.random() * (rect.width * 0.55)
          : rect.width * 0.55 + Math.random() * Math.min(w, h) * 0.22;
        const px = cx + Math.cos(angle) * radius;
        const py = cy + Math.sin(angle) * radius;
        const speed = 1.4 + Math.random() * 4.4;

        particles.push({
          x: px,
          y: py,
          vx: Math.cos(angle) * speed + (Math.random() - 0.5) * 1.1,
          vy: Math.sin(angle) * speed - (1.4 + Math.random() * 2.2),
          r: 1.1 + Math.random() * 2.2,
          alpha: 0.78 + Math.random() * 0.22,
          decay: 0.017 + Math.random() * 0.014,
          color: palette[i % palette.length],
          swirl: (Math.random() - 0.5) * 0.055,
        });
      }

      const startTime = performance.now();
      const durationMs = 660;

      const frame = (now: number) => {
        const pNorm = Math.min(1, (now - startTime) / durationMs);
        ctx.clearRect(0, 0, w, h);

        for (const p of particles) {
          p.vx += p.swirl;
          p.vx *= 0.985;
          p.vy = p.vy * 0.985 - 0.032;
          p.x += p.vx;
          p.y += p.vy;
          p.alpha = Math.max(0, p.alpha - p.decay * (1 + pNorm * 0.65));
          if (p.alpha <= 0.01) continue;

          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1 - pNorm * 0.35), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;

        if (pNorm < 1) {
          rafRef.current = requestAnimationFrame(frame);
        } else {
          doneRef.current();
        }
      };

      rafRef.current = requestAnimationFrame(frame);
    }, 1250);

    return () => {
      window.clearTimeout(t0);
      window.clearTimeout(t1);
      window.clearTimeout(startDissolveTimer);
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [accentColor, theme]);

  const strokeGradId = `splashZ_${uid}`;
  const isDark = theme === "dark";

  return (
    <div
      role="status"
      aria-label="Loading ZPayAI"
      className={`fixed inset-0 z-[70] flex h-[100dvh] w-screen items-center justify-center select-none ${
        phase === "dissolving" ? "pointer-events-none" : ""
      }`}
    >
      {/* Theme & Styling-Aware Backdrop Veil */}
      <div
        className={`theme-surface pointer-events-none absolute inset-0 bg-[var(--bg-app)] transition-opacity duration-500 ease-out ${
          phase === "dissolving" ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Crisp DPR Particle Dissolve Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20 h-full w-full"
      />

      {/* Centered Monochrome / Styling-Aware Branded Emblem */}
      <div
        ref={logoWrapRef}
        className={`relative z-10 flex flex-col items-center gap-4 transition-all duration-300 ease-out ${
          phase === "dissolving" ? "scale-105 opacity-0" : "scale-100 opacity-100"
        }`}
      >
        <div
          style={{
            boxShadow: isDark
              ? `0 0 42px -10px ${accentColor}55, inset 0 1px 0 rgba(255,255,255,0.12)`
              : `0 18px 42px -18px ${accentColor}55, inset 0 1px 0 rgba(255,255,255,0.9)`,
          }}
          className="relative flex h-[84px] w-[84px] items-center justify-center rounded-[24px] border border-[var(--border-strong)] bg-[var(--bg-card)] transition-colors sm:h-[96px] sm:w-[96px] sm:rounded-[28px]"
        >
          {/* Subtle accent orbital ring matching user styling */}
          <span
            style={{ borderColor: accentColor }}
            className="pointer-events-none absolute -inset-1.5 rounded-[28px] border opacity-25 animate-pulse sm:rounded-[32px]"
          />

          {/* Silver-White / Graphite Monochrome ZPay Monogram tinted subtly with user accent */}
          <svg
            width="52"
            height="52"
            viewBox="0 0 40 40"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={strokeGradId} x1="8" y1="6" x2="32" y2="34" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor={isDark ? "#FFFFFF" : "#3F3F46"} />
                <stop offset="52%" stopColor={isDark ? "#D4D4D8" : "#71717A"} />
                <stop offset="100%" stopColor={accentColor || "#C9972B"} />
              </linearGradient>
            </defs>
            <path
              d="M12 12H28L12.5 28H28"
              stroke={`url(#${strokeGradId})`}
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M20 7.5V11M20 29V32.5"
              stroke={`url(#${strokeGradId})`}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Minimalist Styling-Aware Progress Bar */}
        <div className="h-[3px] w-24 overflow-hidden rounded-full bg-[var(--border-main)]">
          <div
            style={{
              width: `${progress}%`,
              background: `linear-gradient(90deg, ${isDark ? "#A1A1AA" : "#71717A"}, ${accentColor || "#C9972B"})`,
            }}
            className="h-full rounded-full transition-[width] duration-700 ease-out"
          />
        </div>
      </div>
    </div>
  );
}
