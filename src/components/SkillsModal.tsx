"use client";

import React, { useState } from "react";
import { Check, Plus, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { Locale } from "@/lib/i18n/translations";
import { AiSkill } from "@/lib/skills/catalog";

interface SkillsModalProps {
  open: boolean;
  locale: Locale;
  builtinSkills: AiSkill[];
  customSkills: AiSkill[];
  enabledIds: string[];
  onToggleSkill: (id: string) => void;
  onAddCustomSkill: (skill: { name: string; description: string; instruction: string }) => void;
  onDeleteCustomSkill: (id: string) => void;
  onClose: () => void;
}

export function SkillsModal({
  open,
  locale,
  builtinSkills,
  customSkills,
  enabledIds,
  onToggleSkill,
  onAddCustomSkill,
  onDeleteCustomSkill,
  onClose,
}: SkillsModalProps) {
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [instruction, setInstruction] = useState("");

  if (!open) return null;

  const t =
    locale === "ru"
      ? {
          title: "Скиллы ИИ (Skills)",
          subtitle: "Управляйте поведением и форматом ответов ИИ — активные скиллы сразу меняют стиль и глубину работы модели.",
          activeCount: `Активно: ${enabledIds.length}`,
          builtinTitle: "Встроенные скиллы",
          customTitle: "Мои скиллы",
          addBtn: "Создать свой скилл",
          namePh: "Название (например: Юрист РК или Python-ментор)",
          descPh: "Короткое описание (необязательно)",
          instrPh: "Точная инструкция для ИИ: как отвечать, какой формат использовать, на что обращать внимание...",
          saveBtn: "Сохранить и включить",
          cancelBtn: "Отмена",
          doneBtn: "Готово",
          on: "Вкл",
          off: "Выкл",
        }
      : locale === "kz"
        ? {
            title: "ЖИ дағдылары (Skills)",
            subtitle: "ЖИ мінез-құлқы мен жауап форматын басқарыңыз — белсенді дағдылар модель жауабын бірден өзгертеді.",
            activeCount: `Белсенді: ${enabledIds.length}`,
            builtinTitle: "Кірістірілген дағдылар",
            customTitle: "Менің дағдыларым",
            addBtn: "Өз дағдымды қосу",
            namePh: "Атауы (мысалы: ҚР заңгері немесе Python тәлімгері)",
            descPh: "Қысқаша сипаттама (міндетті емес)",
            instrPh: "ЖИ үшін нақты нұсқаулық: қалай жауап беру керек, қандай форматта...",
            saveBtn: "Сақтау және қосу",
            cancelBtn: "Бас тарту",
            doneBtn: "Дайын",
            on: "Қосулы",
            off: "Өшірулі",
          }
        : {
            title: "AI Skills",
            subtitle: "Control how ZPayAI reasons, formats, and acts — enabled skills actively shape every AI response.",
            activeCount: `Active: ${enabledIds.length}`,
            builtinTitle: "Built-in Skills",
            customTitle: "Custom Skills",
            addBtn: "Create custom skill",
            namePh: "Skill name (e.g. Startup Pitch Coach or Rust Expert)",
            descPh: "Short description (optional)",
            instrPh: "Exact system instruction for the AI: tone, structure, rules, output format...",
            saveBtn: "Save & enable",
            cancelBtn: "Cancel",
            doneBtn: "Done",
            on: "On",
            off: "Off",
          };

  const handleSaveCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !instruction.trim()) return;
    onAddCustomSkill({
      name: name.trim().slice(0, 60),
      description: description.trim().slice(0, 140) || instruction.trim().slice(0, 100),
      instruction: instruction.trim().slice(0, 1200),
    });
    setName("");
    setDescription("");
    setInstruction("");
    setCreating(false);
  };

  const renderCard = (skill: AiSkill, isCustom = false) => {
    const enabled = enabledIds.includes(skill.id);
    return (
      <div
        key={skill.id}
        onClick={() => onToggleSkill(skill.id)}
        className={`cursor-pointer rounded-2xl border p-3.5 transition ${
          enabled
            ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/35"
            : "border-[var(--border-main)] bg-[var(--bg-subtle)]/55 hover:border-[var(--border-strong)]"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                {skill.name}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  enabled
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-muted)]"
                }`}
              >
                {enabled ? t.on : t.off}
              </span>
            </div>
            <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
              {skill.description}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {isCustom && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteCustomSkill(skill.id);
                }}
                aria-label="Delete custom skill"
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:border-red-400 hover:text-red-500"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <div
              className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                enabled
                  ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[var(--accent-gold-fg)]"
                  : "border-[var(--border-strong)] bg-[var(--bg-card)]"
              }`}
            >
              {enabled && <Check className="h-3.5 w-3.5" />}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      onClick={onClose}
      className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-modal-in theme-surface flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[var(--border-main)] bg-[var(--bg-card)] pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[86vh] sm:rounded-3xl sm:pb-0"
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--border-main)] px-5 py-4">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-bold tracking-tight text-[var(--text-primary)]">
                  {t.title}
                </h2>
                <span className="rounded-full border border-[var(--accent-gold)]/50 bg-[var(--accent-gold-soft)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--text-primary)]">
                  {t.activeCount}
                </span>
              </div>
              <p className="mt-0.5 text-[12px] leading-snug text-[var(--text-secondary)]">
                {t.subtitle}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close skills"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Custom Skill Builder */}
          {creating ? (
            <form
              onSubmit={handleSaveCustom}
              className="space-y-2.5 rounded-2xl border border-[var(--accent-gold)] bg-[var(--bg-subtle)] p-4"
            >
              <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                {t.addBtn}
              </div>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.namePh}
                className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[13px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t.descPh}
                className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              />
              <textarea
                rows={3}
                required
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                placeholder={t.instrPh}
                className="w-full resize-none rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-3.5 py-1.5 text-[12px] font-medium text-[var(--text-secondary)]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[var(--btn-primary-bg)] px-4 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)]"
                >
                  {t.saveBtn}
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/25 py-2.5 text-[12.5px] font-semibold text-[var(--text-primary)] transition hover:bg-[var(--accent-gold-soft)]/50"
            >
              <Plus className="h-4 w-4 text-[var(--accent-gold)]" />
              {t.addBtn}
            </button>
          )}

          {customSkills.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {t.customTitle}
              </div>
              {customSkills.map((s) => renderCard(s, true))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {t.builtinTitle}
            </div>
            {builtinSkills.map((s) => renderCard(s, false))}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 justify-end border-t border-[var(--border-main)] px-5 py-3">
          <button
            onClick={onClose}
            className="rounded-full bg-[var(--btn-primary-bg)] px-5 py-2 text-[13px] font-semibold text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)]"
          >
            {t.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
