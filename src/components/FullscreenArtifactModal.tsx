"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Minimize2,
  Printer,
  RotateCcw,
  X,
} from "lucide-react";
import { ArtifactFile, downloadSingleArtifact } from "@/lib/artifacts/parser";
import { Locale } from "@/lib/i18n/translations";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface FullscreenArtifactModalProps {
  file: ArtifactFile | null;
  locale: Locale;
  onUpdateContent?: (path: string, nextContent: string) => void;
  onFixRuntimeError?: (file: ArtifactFile, errorText: string) => void;
  onClose: () => void;
}

function parseCsvRows(csv: string): string[][] {
  return csv
    .trim()
    .split(/\r?\n/)
    .slice(0, 120)
    .map((line) => line.split(",").map((cell) => cell.trim().replace(/^"|"$/g, "")));
}

export function FullscreenArtifactModal({
  file,
  locale,
  onUpdateContent,
  onFixRuntimeError,
  onClose,
}: FullscreenArtifactModalProps) {
  const [viewMode, setViewMode] = useState<"preview" | "code">("preview");
  const [reloadKey, setReloadKey] = useState(0);
  const [copied, setCopied] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [imageZoomed, setImageZoomed] = useState(false);

  const L =
    (
      {
        en: { preview: "Preview", code: "Code", reload: "Reload", print: "Print / PDF", copy: "Copy", save: "Save", exit: "Exit", exitTitle: "Exit fullscreen (Esc)", fix: "Fix with AI", zoomHint: "Click image to zoom" },
        ru: { preview: "Превью", code: "Код", reload: "Перезапустить", print: "Печать / PDF", copy: "Копировать", save: "Скачать", exit: "Закрыть", exitTitle: "Выйти (Esc)", fix: "Исправить через ИИ", zoomHint: "Нажмите на фото для увеличения" },
        kz: { preview: "Көру", code: "Код", reload: "Қайта жүктеу", print: "Басып шығару / PDF", copy: "Көшіру", save: "Жүктеу", exit: "Жабу", exitTitle: "Толық экраннан шығу (Esc)", fix: "ЖИ арқылы түзету", zoomHint: "Үлкейту үшін суретті басыңыз" },
        es: { preview: "Vista previa", code: "Código", reload: "Recargar", print: "Imprimir / PDF", copy: "Copiar", save: "Guardar", exit: "Salir", exitTitle: "Salir (Esc)", fix: "Corregir con IA", zoomHint: "Pulsa la imagen para ampliar" },
        zh: { preview: "预览", code: "代码", reload: "重新加载", print: "打印 / PDF", copy: "复制", save: "下载", exit: "退出", exitTitle: "退出全屏 (Esc)", fix: "使用 AI 修复", zoomHint: "点击图片缩放" },
        de: { preview: "Vorschau", code: "Code", reload: "Neu laden", print: "Drucken / PDF", copy: "Kopieren", save: "Speichern", exit: "Schließen", exitTitle: "Vollbild beenden (Esc)", fix: "Mit KI beheben", zoomHint: "Zum Zoomen anklicken" },
        fr: { preview: "Aperçu", code: "Code", reload: "Recharger", print: "Imprimer / PDF", copy: "Copier", save: "Enregistrer", exit: "Fermer", exitTitle: "Quitter (Esc)", fix: "Corriger avec l'IA", zoomHint: "Cliquez pour zoomer" },
        tr: { preview: "Önizleme", code: "Kod", reload: "Yenile", print: "Yazdır / PDF", copy: "Kopyala", save: "İndir", exit: "Kapat", exitTitle: "Tam ekrandan çık (Esc)", fix: "YZ ile düzelt", zoomHint: "Yakınlaştırmak için tıklayın" },
      } as const
    )[locale] ?? { preview: "Preview", code: "Code", reload: "Reload", print: "Print / PDF", copy: "Copy", save: "Save", exit: "Exit", exitTitle: "Exit fullscreen (Esc)", fix: "Fix with AI", zoomHint: "Click image to zoom" };

  const canPreview = Boolean(
    file &&
      (file.language === "html" ||
        file.language === "svg" ||
        file.language === "markdown" ||
        file.language === "word" ||
        file.language === "csv" ||
        file.language === "image")
  );

  useEffect(() => {
    if (!file) return;
    setPreviewError(null);
    setViewMode(
      file.language === "html" ||
        file.language === "svg" ||
        file.language === "markdown" ||
        file.language === "word" ||
        file.language === "csv" ||
        file.language === "image"
        ? "preview"
        : "code"
    );
    setReloadKey((k) => k + 1);
  }, [file?.path]);

  useEffect(() => {
    if (!file) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data === "object" && e.data.__zpayPreviewError) {
        setPreviewError(String(e.data.__zpayPreviewError).slice(0, 260));
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", onMessage);
    };
  }, [file, onClose]);

  if (!file || typeof document === "undefined") return null;

  const isDocLike = file.language === "word" || file.language === "markdown";

  const handlePrintDoc = () => {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) return;
    const escaped = file.content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\n/g, "<br/>");
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${file.path}</title><style>body{font-family:system-ui,sans-serif;max-width:780px;margin:40px auto;padding:0 24px;line-height:1.6;color:#111}</style></head><body>${escaped}</body></html>`);
    win.document.close();
    win.focus();
    win.print();
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={file.path}
      className="animate-backdrop fixed inset-0 z-[90] flex h-[100dvh] w-screen flex-col bg-[var(--bg-app)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-[var(--text-primary)]"
    >
      {/* Compact Top Fullscreen Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-card)]/95 px-3 py-2 backdrop-blur-md sm:px-5 sm:py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-[12px] font-semibold text-[var(--text-primary)] sm:text-[13px]">
            {file.path}
          </span>
          <span className="hidden rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold uppercase text-[var(--text-secondary)] sm:inline">
            {file.language}
          </span>
        </div>

        <div className="no-scrollbar flex shrink-0 items-center gap-1.5 overflow-x-auto">
          {canPreview && file.language !== "image" && (
            <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] p-0.5 text-[11px]">
              <button
                onClick={() => setViewMode("preview")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                  viewMode === "preview"
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{L.preview}</span>
              </button>
              <button
                onClick={() => setViewMode("code")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                  viewMode === "code"
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{L.code}</span>
              </button>
            </div>
          )}

          {file.language === "html" && viewMode === "preview" && (
            <button
              onClick={() => {
                setPreviewError(null);
                setReloadKey((k) => k + 1);
              }}
              title={L.reload}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}

          {isDocLike && (
            <button
              onClick={handlePrintDoc}
              title={L.print}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Printer className="h-3.5 w-3.5" />
            </button>
          )}

          {file.language !== "image" && (
            <button
              onClick={() => {
                void navigator.clipboard.writeText(file.content);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              title={L.copy}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          <button
            onClick={() => downloadSingleArtifact(file)}
            title={L.save}
            className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{L.save}</span>
          </button>

          <button
            onClick={onClose}
            aria-label="Exit fullscreen"
            title={L.exitTitle}
            className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-3 text-[11.5px] font-semibold text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)]"
          >
            <Minimize2 className="h-3.5 w-3.5 sm:hidden" />
            <X className="hidden h-3.5 w-3.5 sm:inline" />
            <span className="hidden sm:inline">{L.exit}</span>
          </button>
        </div>
      </div>

      {/* Runtime Error Alert for HTML/3D Apps */}
      {previewError && file.language === "html" && viewMode === "preview" && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-amber-500/40 bg-amber-500/12 px-4 py-2 text-[12px] text-amber-700 dark:text-amber-300">
          <span className="flex min-w-0 items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate font-mono">{previewError}</span>
          </span>
          {onFixRuntimeError && (
            <button
              onClick={() => {
                onClose();
                onFixRuntimeError(file, previewError);
              }}
              className="shrink-0 rounded-full bg-[var(--btn-primary-bg)] px-3 py-1 text-[11.5px] font-semibold text-[var(--btn-primary-fg)]"
            >
              {L.fix}
            </button>
          )}
        </div>
      )}

      {/* Fullscreen Main Canvas / Document Reader / Code Editor */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {file.language === "image" ? (
          <div
            onClick={onClose}
            className="flex h-full w-full flex-col items-center justify-center overflow-auto bg-black/92 p-4"
          >
            <img
              src={file.content}
              alt={file.path}
              onClick={(e) => {
                e.stopPropagation();
                setImageZoomed((z) => !z);
              }}
              title={L.zoomHint}
              className={`rounded-xl shadow-2xl transition-transform duration-200 ${
                imageZoomed
                  ? "max-h-none max-w-none cursor-zoom-out scale-100"
                  : "max-h-[82dvh] max-w-full cursor-zoom-in object-contain"
              }`}
            />
            <span className="mt-3 rounded-full bg-white/10 px-3 py-1 text-[11px] text-white/75 backdrop-blur-xs">
              {L.zoomHint}
            </span>
          </div>
        ) : viewMode === "preview" && file.language === "html" ? (
          <iframe
            key={reloadKey}
            title={`Fullscreen: ${file.path}`}
            srcDoc={`<script>window.addEventListener('error',function(e){try{parent.postMessage({__zpayPreviewError:(e.message||'Runtime error')+' (line '+e.lineno+')'},'*');}catch(_){}});</script>${file.content}`}
            sandbox="allow-scripts allow-pointer-lock"
            allow="fullscreen"
            className="h-full w-full border-0 bg-white"
          />
        ) : viewMode === "preview" && file.language === "svg" ? (
          <div className="flex h-full w-full items-center justify-center bg-white p-6">
            <iframe
              title={`Fullscreen SVG: ${file.path}`}
              srcDoc={`<!doctype html><html><body style="margin:0;display:flex;align-items:center;justify-content:center;min-height:100vh">${file.content}</body></html>`}
              sandbox=""
              className="h-full w-full border-0"
            />
          </div>
        ) : viewMode === "preview" && isDocLike ? (
          <div className="h-full overflow-y-auto px-3 py-5 sm:px-8 sm:py-8">
            <article className="mx-auto min-h-[80dvh] w-full max-w-[820px] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 shadow-sm sm:p-10">
              <MarkdownRenderer content={file.content} />
            </article>
          </div>
        ) : viewMode === "preview" && file.language === "csv" ? (
          <div className="h-full overflow-auto p-4 sm:p-6">
            <div className="mx-auto max-w-[1100px] overflow-x-auto rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3">
              <table className="w-full text-left text-[12.5px]">
                <tbody>
                  {parseCsvRows(file.content).map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className={
                        rIdx === 0
                          ? "border-b border-[var(--border-strong)] font-semibold"
                          : "border-b border-[var(--border-main)]/50"
                      }
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="h-full p-3 sm:p-5">
            <textarea
              value={file.content}
              readOnly={!onUpdateContent}
              onChange={(e) => onUpdateContent?.(file.path, e.target.value)}
              spellCheck={false}
              className="h-full w-full resize-none rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 font-mono text-[13px] leading-relaxed text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
            />
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
