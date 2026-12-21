"use client";

import React, { useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Locale } from "@/lib/i18n/translations";

interface VaultLockScreenProps {
  locale: Locale;
  onUnlock: (password: string) => Promise<boolean>;
  onResetVault: () => void;
}

const LOCK_COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    unlockBtn: string;
    wrongPass: string;
    resetLink: string;
  }
> = {
  en: {
    title: "ZPayAI Vault Locked",
    subtitle: "Enter your local password to decrypt saved chats (AES-256-GCM · stays on your device).",
    placeholder: "Local vault password",
    unlockBtn: "Unlock ZPayAI",
    wrongPass: "Incorrect password. Try again.",
    resetLink: "Forgot password? Reset local vault & start fresh",
  },
  ru: {
    title: "Сейф ZPayAI заблокирован",
    subtitle: "Введите локальный пароль для расшифровки чатов (AES-256-GCM · не покидает устройство).",
    placeholder: "Пароль локального сейфа",
    unlockBtn: "Разблокировать",
    wrongPass: "Неверный пароль. Попробуйте ещё раз.",
    resetLink: "Забыли пароль? Сбросить локальный сейф и начать заново",
  },
  kz: {
    title: "ZPayAI сейфі құлыпталған",
    subtitle: "Сақталған чаттарды ашу үшін жергілікті құпиясөзді енгізіңіз (AES-256-GCM).",
    placeholder: "Жергілікті сейф құпиясөзі",
    unlockBtn: "Құлыпты ашу",
    wrongPass: "Құпиясөз қате. Қайта көріңіз.",
    resetLink: "Құпиясөзді ұмыттыңыз ба? Сейфті тазалап қайта бастау",
  },
  es: {
    title: "Bóveda de ZPayAI bloqueada",
    subtitle: "Introduce tu contraseña local para descifrar tus chats guardados (AES-256-GCM).",
    placeholder: "Contraseña local",
    unlockBtn: "Desbloquear ZPayAI",
    wrongPass: "Contraseña incorrecta. Inténtalo de nuevo.",
    resetLink: "¿Olvidaste la contraseña? Restablecer bóveda local",
  },
  zh: {
    title: "ZPayAI 本地保险库已锁定",
    subtitle: "请输入本地密码以解密已保存的对话（AES-256-GCM · 仅限本设备）。",
    placeholder: "本地保险库密码",
    unlockBtn: "解锁 ZPayAI",
    wrongPass: "密码错误，请重试。",
    resetLink: "忘记密码？重置本地保险库并重新开始",
  },
  de: {
    title: "ZPayAI-Tresor gesperrt",
    subtitle: "Gib dein lokales Passwort ein, um gespeicherte Chats zu entschlüsseln (AES-256-GCM).",
    placeholder: "Lokales Tresor-Passwort",
    unlockBtn: "ZPayAI entsperren",
    wrongPass: "Falsches Passwort. Bitte erneut versuchen.",
    resetLink: "Passwort vergessen? Lokalen Tresor zurücksetzen",
  },
  fr: {
    title: "Coffre ZPayAI verrouillé",
    subtitle: "Saisissez votre mot de passe local pour déchiffrer vos chats enregistrés (AES-256-GCM).",
    placeholder: "Mot de passe du coffre",
    unlockBtn: "Déverrouiller ZPayAI",
    wrongPass: "Mot de passe incorrect. Réessayez.",
    resetLink: "Mot de passe oublié ? Réinitialiser le coffre local",
  },
  tr: {
    title: "ZPayAI Kasası Kilitli",
    subtitle: "Kayıtlı sohbetlerin şifresini çözmek için yerel parolanızı girin (AES-256-GCM).",
    placeholder: "Yerel kasa parolası",
    unlockBtn: "ZPayAI Kilidini Aç",
    wrongPass: "Yanlış parola. Tekrar deneyin.",
    resetLink: "Parolayı unuttunuz mu? Yerel kasayı sıfırla",
  },
};

export function VaultLockScreen({ locale, onUnlock, onResetVault }: VaultLockScreenProps) {
  const c = LOCK_COPY[locale];
  const [pass, setPass] = useState("");
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pass.trim()) return;
    setBusy(true);
    setError(false);
    const ok = await onUnlock(pass.trim());
    setBusy(false);
    if (!ok) {
      setError(true);
    } else {
      setPass("");
    }
  };

  return (
    <div className="theme-surface fixed inset-0 z-50 flex flex-col items-center justify-center bg-[var(--bg-app)] px-5 text-center">
      <div className="w-full max-w-sm rounded-3xl border border-[var(--border-main)] bg-[var(--bg-card)] p-7 shadow-xl">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--accent-gold)]">
          <Lock className="h-7 w-7" />
        </div>
        <h1 className="text-[20px] font-bold tracking-tight text-[var(--text-primary)]">
          {c.title}
        </h1>
        <p className="mt-2 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
          {c.subtitle}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-3">
          <input
            type="password"
            autoFocus
            value={pass}
            onChange={(e) => {
              setPass(e.target.value);
              setError(false);
            }}
            placeholder={c.placeholder}
            className="w-full rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-4 py-2.5 text-center text-[14px] text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
          />
          {error && <div className="text-[12px] font-medium text-red-500">{c.wrongPass}</div>}
          <button
            type="submit"
            disabled={busy || !pass.trim()}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13.5px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)] disabled:opacity-50"
          >
            <span>{c.unlockBtn}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <button
          type="button"
          onClick={onResetVault}
          className="mt-5 text-[11.5px] text-[var(--text-muted)] underline-offset-2 hover:text-red-500 hover:underline"
        >
          {c.resetLink}
        </button>
      </div>
    </div>
  );
}
