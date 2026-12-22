"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowUp,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  EyeOff,
  FileCheck2,
  FolderOpen,
  Globe,
  HardDrive,
  Lock,
  Maximize2,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Palette,
  PanelLeft,
  PanelRight,
  Paperclip,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Square,
  Sun,
  Trash2,
  Wallet,
  Wand2,
  X,
} from "lucide-react";
import {
  AgentPlanStep,
  ArtifactFile,
  downloadArtifactsAsZip,
  downloadSingleArtifact,
  inferLanguageFromPath,
  sanitizeArtifactPath,
  stripProtocolBlocksFromChat,
} from "@/lib/artifacts/parser";
import { isSupportedLocale, Locale, pickLocale, TRANSLATIONS } from "@/lib/i18n/translations";
import {
  clearAllLocalVaultData,
  disableVaultPassword,
  isVaultPasswordEnabled,
  loadChatsFromStorage,
  saveChatsToStorage,
  setupVaultPassword,
  unlockVaultWithPassword,
} from "@/lib/security/vault";
import {
  applySettingsToDocument,
  DEFAULT_SETTINGS,
  loadSettings,
  persistSettings,
  ReasoningLevel,
  ZPaySettings,
} from "@/lib/settings/store";
import { MediaInlinePart, prepareUploadedMedia } from "@/lib/media/clientMedia";
import {
  AiSkill,
  getBuiltinSkills,
  getDefaultEnabledSkillIds,
  loadSkillsState,
  saveSkillsState,
} from "@/lib/skills/catalog";
import {
  clearAllChatAssets,
  deleteChatAssets,
  loadChatAssets,
  PersistedChatAttachment,
  saveChatAssets,
} from "@/lib/storage/chatMediaDb";
import { AmbientBackground } from "./AmbientBackground";
import { FullscreenArtifactModal } from "./FullscreenArtifactModal";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { SkillsModal } from "./SkillsModal";
import {
  AgentActivityItem,
  RightTabKind,
  RightWorkspacePane,
  RightWorkspaceTab,
} from "./RightWorkspacePane";
import { SettingsModal } from "./SettingsModal";
import { SplashLoader } from "./SplashLoader";
import { StylingModal } from "./StylingModal";
import { VaultLockScreen } from "./VaultLockScreen";
import { WelcomeScreen } from "./WelcomeScreen";
import { ZPayLogo } from "./ZPayLogo";

interface OverpayModel {
  id: string;
  label: string;
  provider: string;
  estCentsPerCall: number;
}

interface StatusPayload {
  networkDefault: "testnet" | "mainnet";
  quote: {
    zecUsd: number;
    usdKzt: number;
    zecKzt: number;
    source: string;
    fetchedAt: string;
  };
  overpay: {
    configured: boolean;
    connected: boolean;
    error?: string;
    coreBalanceCents: number | null;
    allowanceAddress: {
      address: string;
      paymentUri: string;
      requiredConfirmations: number;
      qrDataUrl: string;
    } | null;
  };
  models: OverpayModel[];
  economics: {
    totalInvoicesCreated: number;
    totalOrdersFulfilled: number;
    grossRevenueCents: number;
    totalInferenceCostCents: number;
    netSurplusCents: number;
    avgMarginPercent: number;
    estimatedSelfFundedFutureCalls: number;
    recentOrders: Array<{
      invoiceId: string;
      serviceTitle: string;
      paymentMode: "testnet_sandbox" | "overpay_zec_load";
      priceUsdCents: number;
      overpayCostCents: number;
      netSurplusCents: number;
      fulfilledAt: string;
    }>;
  };
}

interface InvoicePayload {
  invoice: {
    invoiceId: string;
    serviceId: string;
    serviceTitle: string;
    network: "testnet" | "mainnet";
    paymentMode: "testnet_sandbox" | "overpay_zec_load";
    status: "awaiting_payment" | "paid_ready" | "fulfilled";
    priceUsdCents: number;
    quotedZec: string;
    zip321Uri: string;
    memoText: string;
    overpayLoadOrderId?: string;
  };
  invoiceToken?: string;
  address: string;
  memoBytes: number;
  priceKzt: number;
  qrDataUrl: string;
}

interface RecommendedProduct {
  title: string;
  asin: string;
  price?: string;
  rating?: string;
  imageUrl?: string;
  amazonUrl: string;
  overpayBuyUrl: string;
}

interface AgentStepTrace {
  step: number;
  name: string;
  listingId: string;
  orderId: string;
  costCents: number;
  status: "completed" | "simulated";
}

interface ChatMessageItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachmentName?: string;
  attachmentSizeKb?: number;
  attachmentPreview?: string;
  model?: string;
  chargedCents?: number;
  elapsedMs?: number;
  refinedPrompt?: string | null;
  liveOverpay?: boolean;
  products?: RecommendedProduct[];
  images?: Array<{ title: string; imageUrl: string; fullUrl: string; source: string }>;
  webSources?: Array<{ title: string; url: string; snippet: string }>;
  artifacts?: ArtifactFile[];
  planSteps?: AgentPlanStep[];
  agentSteps?: AgentStepTrace[];
  receipt?: Record<string, unknown>;
  streaming?: boolean;
}

interface SavedChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessageItem[];
}

type TabKey = "workspace" | "treasury" | "payQr";

const FALLBACK_MODELS: OverpayModel[] = [
  { id: "auto", label: "Auto (Overpay + 65K Failover)", provider: "ZPayAI", estCentsPerCall: 1 },
  { id: "direct:gemini-3.5-flash-lite", label: "Gemini 3.5 Flash Lite (65K Turbo)", provider: "Google Direct", estCentsPerCall: 0 },
  { id: "direct:gemini-3.5-flash", label: "Gemini 3.5 Flash (65K Coding)", provider: "Google Direct", estCentsPerCall: 0 },
  { id: "or:openrouter/free", label: "OpenRouter Auto (Free Smart Router)", provider: "OpenRouter", estCentsPerCall: 0 },
  { id: "or:z-ai/glm-5.3:free", label: "GLM 5.3 (1M Ctx · Free)", provider: "OpenRouter", estCentsPerCall: 0 },
  { id: "or:nvidia/nemotron-3.5-lightning:free", label: "Nemotron 3.5 Lightning (Free)", provider: "OpenRouter", estCentsPerCall: 0 },
  { id: "~openai/gpt-luna-latest", label: "GPT-6 Luna", provider: "Overpay · OpenAI", estCentsPerCall: 2 },
  { id: "meta-llama/llama-3.3-70b-instruct", label: "Llama 3.3 70B", provider: "Overpay · Meta", estCentsPerCall: 1 },
  { id: "~openai/gpt-mini-latest", label: "GPT Mini", provider: "Overpay · OpenAI", estCentsPerCall: 1 },
  { id: "~google/gemini-flash-latest", label: "Gemini Flash", provider: "Overpay · Google", estCentsPerCall: 1 },
  { id: "~anthropic/claude-haiku-latest", label: "Claude Haiku", provider: "Overpay · Anthropic", estCentsPerCall: 1 },
  { id: "~anthropic/claude-sonnet-latest", label: "Claude Sonnet", provider: "Overpay · Anthropic", estCentsPerCall: 4 },
  { id: "~deepseek/deepseek-flash-latest", label: "DeepSeek Flash", provider: "Overpay · DeepSeek", estCentsPerCall: 1 },
  { id: "~x-ai/grok-latest", label: "Grok Latest", provider: "Overpay · xAI", estCentsPerCall: 2 },
  { id: "mistralai/mistral-large-2512", label: "Mistral Large", provider: "Overpay · Mistral", estCentsPerCall: 2 },
];

const EXTRA_LABELS: Record<
  Locale,
  {
    styling: string;
    settings: string;
    chatsHeading: string;
    noSavedChats: string;
    privateMode: string;
    savedMode: string;
    privateHint: string;
    savedHint: string;
    toggleSidebar: string;
    toggleBrowser: string;
    lockApp: string;
    openInBrowser: string;
    haveTxid: string;
    sendAria: string;
    capSuffix: string;
  }
> = {
  en: {
    styling: "Styling",
    settings: "Settings",
    chatsHeading: "Saved chats",
    noSavedChats: "No saved chats yet",
    privateMode: "Private (RAM)",
    savedMode: "Saved chat",
    privateHint: "RAM only · erased on close",
    savedHint: "Saved locally on this device",
    toggleSidebar: "Show or hide sidebar",
    toggleBrowser: "Open or hide private browser",
    lockApp: "Lock",
    openInBrowser: "Preview",
    haveTxid: "Have a testnet txid?",
    sendAria: "Send message",
    capSuffix: "cap",
  },
  ru: {
    styling: "Стайлинг",
    settings: "Настройки",
    chatsHeading: "Сохранённые чаты",
    noSavedChats: "Сохранённых чатов пока нет",
    privateMode: "Приватный (RAM)",
    savedMode: "Сохранённый",
    privateHint: "Только в RAM · сотрётся при закрытии",
    savedHint: "Сохраняется локально на устройстве",
    toggleSidebar: "Скрыть или показать панель",
    toggleBrowser: "Открыть или скрыть браузер",
    lockApp: "Заблокировать",
    openInBrowser: "В браузере",
    haveTxid: "Есть тестовый txid?",
    sendAria: "Отправить сообщение",
    capSuffix: "лимит",
  },
  kz: {
    styling: "Стильдеу",
    settings: "Баптаулар",
    chatsHeading: "Сақталған чаттар",
    noSavedChats: "Сақталған чаттар әзірге жоқ",
    privateMode: "Құпия (RAM)",
    savedMode: "Сақталған",
    privateHint: "Тек RAM-да · жабылғанда өшеді",
    savedHint: "Осы құрылғыда жергілікті сақталады",
    toggleSidebar: "Сол панельді жасыру / ашу",
    toggleBrowser: "Браузерді ашу / жасыру",
    lockApp: "Құлыптау",
    openInBrowser: "Браузерде",
    haveTxid: "Тестнет txid бар ма?",
    sendAria: "Хабарлама жіберу",
    capSuffix: "шегі",
  },
  es: {
    styling: "Estilo",
    settings: "Ajustes",
    chatsHeading: "Chats guardados",
    noSavedChats: "Aún no hay chats guardados",
    privateMode: "Privado (RAM)",
    savedMode: "Guardado",
    privateHint: "Solo en RAM · se borra al cerrar",
    savedHint: "Guardado localmente en este dispositivo",
    toggleSidebar: "Mostrar u ocultar barra lateral",
    toggleBrowser: "Abrir u ocultar navegador privado",
    lockApp: "Bloquear",
    openInBrowser: "Ver",
    haveTxid: "¿Tienes un txid de testnet?",
    sendAria: "Enviar mensaje",
    capSuffix: "límite",
  },
  zh: {
    styling: "视觉风格",
    settings: "设置",
    chatsHeading: "已保存对话",
    noSavedChats: "暂无已保存对话",
    privateMode: "私密 (RAM)",
    savedMode: "本地保存",
    privateHint: "仅存内存 · 关闭即销毁",
    savedHint: "已保存在本设备本地",
    toggleSidebar: "显示或隐藏侧边栏",
    toggleBrowser: "打开或隐藏隐私浏览器",
    lockApp: "锁定",
    openInBrowser: "预览",
    haveTxid: "已有测试网 txid？",
    sendAria: "发送消息",
    capSuffix: "上限",
  },
  de: {
    styling: "Design",
    settings: "Einstellungen",
    chatsHeading: "Gespeicherte Chats",
    noSavedChats: "Noch keine gespeicherten Chats",
    privateMode: "Privat (RAM)",
    savedMode: "Gespeichert",
    privateHint: "Nur im RAM · beim Schließen gelöscht",
    savedHint: "Lokal auf diesem Gerät gespeichert",
    toggleSidebar: "Seitenleiste ein-/ausblenden",
    toggleBrowser: "Privaten Browser ein-/ausblenden",
    lockApp: "Sperren",
    openInBrowser: "Vorschau",
    haveTxid: "Testnet-Txid vorhanden?",
    sendAria: "Nachricht senden",
    capSuffix: "Limit",
  },
  fr: {
    styling: "Style",
    settings: "Paramètres",
    chatsHeading: "Chats enregistrés",
    noSavedChats: "Aucun chat enregistré",
    privateMode: "Privé (RAM)",
    savedMode: "Enregistré",
    privateHint: "RAM uniquement · effacé à la fermeture",
    savedHint: "Enregistré localement sur cet appareil",
    toggleSidebar: "Afficher ou masquer la barre latérale",
    toggleBrowser: "Ouvrir ou masquer le navigateur",
    lockApp: "Verrouiller",
    openInBrowser: "Aperçu",
    haveTxid: "Vous avez un txid testnet ?",
    sendAria: "Envoyer le message",
    capSuffix: "plafond",
  },
  tr: {
    styling: "Stil",
    settings: "Ayarlar",
    chatsHeading: "Kayıtlı sohbetler",
    noSavedChats: "Henüz kayıtlı sohbet yok",
    privateMode: "Gizli (RAM)",
    savedMode: "Kayıtlı",
    privateHint: "Yalnızca RAM · kapanışta silinir",
    savedHint: "Bu cihazda yerel olarak saklanır",
    toggleSidebar: "Kenar çubuğunu göster/gizle",
    toggleBrowser: "Gizli tarayıcıyı aç/gizle",
    lockApp: "Kilitle",
    openInBrowser: "Önizle",
    haveTxid: "Testnet txid'iniz var mı?",
    sendAria: "Mesaj gönder",
    capSuffix: "limit",
  },
};

function resolveChatImageSrc(url: string): string {
  if (!url) return "";
  if (url.startsWith("data:image/") || url.startsWith("/api/image-proxy")) return url;
  return `/api/image-proxy?url=${encodeURIComponent(url)}`;
}

function stripLiveStreamText(raw: string): { text: string; writingFile: boolean } {
  const withoutComplete = stripProtocolBlocksFromChat(raw);
  const openFileIdx = withoutComplete.indexOf(":::file");
  if (openFileIdx >= 0) {
    return { text: withoutComplete.slice(0, openFileIdx).trim(), writingFile: true };
  }
  const openPlanIdx = withoutComplete.indexOf(":::plan");
  if (openPlanIdx >= 0) {
    return { text: withoutComplete.slice(0, openPlanIdx).trim(), writingFile: false };
  }
  return { text: withoutComplete, writingFile: false };
}

function formatUsd(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  const dollars = cents / 100;
  if (dollars > 0 && dollars < 0.01) {
    return `$${dollars.toFixed(4)}`;
  }
  return `$${dollars.toFixed(2)}`;
}

async function computeBrowserSha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export default function ZPayWorkspace() {
  // Appearance, Settings & Panel Visibility (Antigravity-style collapsible panels!)
  const [settings, setSettings] = useState<ZPaySettings>(DEFAULT_SETTINGS);
  const [resolvedTheme, setResolvedTheme] = useState<"light" | "dark">("light");
  const [locale, setLocale] = useState<Locale>("en");
  const [showWelcome, setShowWelcome] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<TabKey>("workspace");
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);
  const [browserOpen, setBrowserOpen] = useState<boolean>(false);
  const [rightTabs, setRightTabs] = useState<RightWorkspaceTab[]>([
    { id: "tab_launcher", kind: "launcher", title: "Workspace" },
  ]);
  const [activeRightTabId, setActiveRightTabId] = useState<string>("tab_launcher");
  const [studioFiles, setStudioFiles] = useState<ArtifactFile[]>([]);
  const [selectedStudioPath, setSelectedStudioPath] = useState<string | null>(null);
  const [useWebSearch, setUseWebSearch] = useState<boolean>(true);
  const [useFileGenerator, setUseFileGenerator] = useState<boolean>(true);
  const [activityLog, setActivityLog] = useState<AgentActivityItem[]>([]);
  const [isDraggingFiles, setIsDraggingFiles] = useState<boolean>(false);
  const [openModal, setOpenModal] = useState<
    "help" | "privacy" | "settings" | "styling" | "skills" | null
  >(null);
  const [fullscreenArtifact, setFullscreenArtifact] = useState<ArtifactFile | null>(null);
  const [preparingMedia, setPreparingMedia] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [draggingPane, setDraggingPane] = useState<"sidebar" | "browser" | null>(null);

  // Per-chat persisted attachments (photos, video frames, docs) remembered across follow-ups!
  const [chatAttachments, setChatAttachments] = useState<PersistedChatAttachment[]>([]);

  // Active AI Skills (built-in + custom)
  const [enabledSkillIds, setEnabledSkillIds] = useState<string[]>(() =>
    getDefaultEnabledSkillIds()
  );
  const [customSkills, setCustomSkills] = useState<AiSkill[]>([]);

  // Local AES-256-GCM Vault state (No-Account Password Lock!)
  const [vaultEnabled, setVaultEnabled] = useState<boolean>(false);
  const [vaultLocked, setVaultLocked] = useState<boolean>(false);
  const [vaultKey, setVaultKey] = useState<CryptoKey | null>(null);

  // Saved vs Private Chat Threads
  const [savedChats, setSavedChats] = useState<SavedChatThread[]>([]);
  const [activeChatId, setActiveChatId] = useState<string>(() => `chat_${Date.now()}`);
  const [isPrivateChat, setIsPrivateChat] = useState<boolean>(false);

  // Live Status & Chat State
  const [status, setStatus] = useState<StatusPayload | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatMode, setChatMode] = useState<string>("general");
  const [selectedModel, setSelectedModel] = useState<string>(DEFAULT_SETTINGS.defaultModel);
  const [reasoningLevel, setReasoningLevel] = useState<ReasoningLevel>(
    DEFAULT_SETTINGS.reasoningLevel
  );
  const [useAmazonSearch, setUseAmazonSearch] = useState<boolean>(false);
  const [sendingChat, setSendingChat] = useState<boolean>(false);
  const [streamStatus, setStreamStatus] = useState<string | null>(null);
  const [thinkingSeconds, setThinkingSeconds] = useState<number>(0);
  const chatAbortRef = useRef<AbortController | null>(null);
  const userStoppedRef = useRef<boolean>(false);
  const [attachedFile, setAttachedFile] = useState<{
    name: string;
    content: string;
    sha256Short: string;
    sizeKb?: number;
    imagePreview?: string;
    mediaBadge?: string;
    mediaParts?: MediaInlinePart[];
  } | null>(null);

  // Zcash Session + Overpay Spend Session unlock state
  const [paymentMode, setPaymentMode] = useState<"testnet_sandbox" | "overpay_zec_load">(
    "testnet_sandbox"
  );
  const [sessionInvoice, setSessionInvoice] = useState<InvoicePayload | null>(null);
  const [sessionToken, setSessionToken] = useState<string | undefined>(undefined);
  const [sessionUnlocked, setSessionUnlocked] = useState<boolean>(false);
  const [showUnlockModal, setShowUnlockModal] = useState<boolean>(false);
  const [confirmingUnlock, setConfirmingUnlock] = useState<boolean>(false);
  const [testnetTxid, setTestnetTxid] = useState("");
  const [pendingTurn, setPendingTurn] = useState<{
    text: string;
    attachmentName?: string;
    attachmentSizeKb?: number;
    attachmentPreview?: string;
    attachmentPayload?: { name: string; content: string };
    mediaParts?: MediaInlinePart[];
    mode: string;
    enableAmazon: boolean;
  } | null>(null);

  const [activeSpendSession, setActiveSpendSession] = useState<{
    id: string;
    cap_cents?: number;
  } | null>(null);
  const [sessionBusy, setSessionBusy] = useState(false);

  // Alerts & Clipboard
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Pay & QR + Receipt Verifier state
  const [zipMode, setZipMode] = useState<"parse" | "build" | "receipt">("parse");
  const [zipInputUri, setZipInputUri] = useState("");
  const [zipAddr, setZipAddr] = useState("");
  const [zipAmount, setZipAmount] = useState("0.015");
  const [zipMemo, setZipMemo] = useState('{"v":1,"app":"ZPayAI","inv":"demo_01"}');
  const [zipLabel, setZipLabel] = useState("ZPayAI");
  const [zipInspectResult, setZipInspectResult] = useState<Record<string, unknown> | null>(null);
  const [zipInspectError, setZipInspectError] = useState<string | null>(null);

  const [receiptJsonInput, setReceiptJsonInput] = useState("");
  const [receiptAnswerInput, setReceiptAnswerInput] = useState("");
  const [receiptVerifyResult, setReceiptVerifyResult] = useState<{
    valid: boolean;
    expectedHash: string;
    actualHash: string;
  } | null>(null);
  const [receiptVerifyError, setReceiptVerifyError] = useState<string | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const receiptFileInputRef = useRef<HTMLInputElement | null>(null);

  const t = TRANSLATIONS[locale];
  const ex = pickLocale(EXTRA_LABELS, locale);
  const availableModels = status?.models?.length ? status.models : FALLBACK_MODELS;

  // Hydrate Settings, Locale, Onboarding vs Returning Splash, Vault & Saved Chats
  useEffect(() => {
    const loaded = loadSettings();
    setSettings(loaded);
    setSelectedModel(loaded.defaultModel);
    setReasoningLevel(loaded.reasoningLevel || "medium");
    // All new chats are open & saved locally by default; user toggles "Private" explicitly for ephemeral RAM mode
    setIsPrivateChat(false);
    setPaymentMode(loaded.defaultNetwork);
    setUseAmazonSearch(loaded.autoAmazonMode);
    setResolvedTheme(applySettingsToDocument(loaded));

    const loadedSkills = loadSkillsState();
    setEnabledSkillIds(loadedSkills.enabledIds);
    setCustomSkills(loadedSkills.customSkills);

    try {
      const savedLocale = localStorage.getItem("zpayai_locale");
      if (isSupportedLocale(savedLocale)) {
        setLocale(savedLocale);
      }
      const onboarded = localStorage.getItem("zpayai_onboarded_v1") === "1";
      if (!onboarded) {
        setShowWelcome(true);
      } else {
        setShowSplash(true);
      }
    } catch {
      // ignore
    }

    const hasVault = isVaultPasswordEnabled();
    setVaultEnabled(hasVault);
    if (hasVault) {
      setVaultLocked(true);
    } else {
      void loadChatsFromStorage<SavedChatThread>(null).then((list) => setSavedChats(list));
    }
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sendingChat]);

  useEffect(() => {
    if (!chatInput && inputRef.current) {
      inputRef.current.style.height = "auto";
    }
  }, [chatInput]);

  // Live ticking stopwatch while AI model is thinking
  useEffect(() => {
    if (!sendingChat) {
      setThinkingSeconds(0);
      return;
    }
    const start = Date.now();
    const interval = setInterval(() => {
      setThinkingSeconds((Date.now() - start) / 1000);
    }, 100);
    return () => clearInterval(interval);
  }, [sendingChat]);

  const updateSettings = (patch: Partial<ZPaySettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      persistSettings(next);
      setResolvedTheme(applySettingsToDocument(next));
      if (patch.defaultModel) setSelectedModel(patch.defaultModel);
      if (patch.defaultNetwork) setPaymentMode(patch.defaultNetwork);
      return next;
    });
  };

  const resetSettings = () => {
    persistSettings(DEFAULT_SETTINGS);
    setSettings(DEFAULT_SETTINGS);
    setSelectedModel(DEFAULT_SETTINGS.defaultModel);
    setPaymentMode(DEFAULT_SETTINGS.defaultNetwork);
    setUseAmazonSearch(DEFAULT_SETTINGS.autoAmazonMode);
    setResolvedTheme(applySettingsToDocument(DEFAULT_SETTINGS));
  };

  const resetStylingOnly = () => {
    updateSettings({
      theme: DEFAULT_SETTINGS.theme,
      contrast: DEFAULT_SETTINGS.contrast,
      stylePreset: DEFAULT_SETTINGS.stylePreset,
      customBg: DEFAULT_SETTINGS.customBg,
      customFg: DEFAULT_SETTINGS.customFg,
      accentColor: DEFAULT_SETTINGS.accentColor,
      font: DEFAULT_SETTINGS.font,
      fontSize: DEFAULT_SETTINGS.fontSize,
      ambientMotion: DEFAULT_SETTINGS.ambientMotion,
      smoothAnimations: DEFAULT_SETTINGS.smoothAnimations,
    });
  };

  // Drag-resize splitters for Left Sidebar and Right Private Browser
  useEffect(() => {
    if (!draggingPane) return;
    const onMove = (e: PointerEvent) => {
      if (draggingPane === "sidebar") {
        const nextW = Math.max(210, Math.min(340, Math.round(e.clientX)));
        updateSettings({ sidebarWidth: nextW });
      } else if (draggingPane === "browser") {
        const nextW = Math.max(340, Math.min(760, Math.round(window.innerWidth - e.clientX)));
        updateSettings({ browserWidth: nextW });
      }
    };
    const onUp = () => setDraggingPane(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [draggingPane]);

  // Global Keyboard Shortcuts (wired to Settings -> Keyboard Shortcuts)
  useEffect(() => {
    if (!settings.keyboardShortcutsEnabled) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === "Escape") {
        if (openModal) setOpenModal(null);
        else if (showUnlockModal) setShowUnlockModal(false);
        return;
      }
      if (!mod) return;
      const lower = e.key.toLowerCase();
      if (lower === "k" && !e.shiftKey) {
        e.preventDefault();
        setActiveChatId(`chat_${Date.now()}`);
        setMessages([]);
        setChatInput("");
        setAttachedFile(null);
        setActiveTab("workspace");
        setTimeout(() => inputRef.current?.focus(), 60);
      } else if (lower === "b" && !e.shiftKey) {
        e.preventDefault();
        setSidebarOpen((v) => !v);
      } else if (lower === "b" && e.shiftKey) {
        e.preventDefault();
        setBrowserOpen((v) => !v);
      } else if (lower === "s" && e.shiftKey) {
        e.preventDefault();
        setOpenModal((curr) => (curr === "styling" ? null : "styling"));
      } else if (e.key === ",") {
        e.preventDefault();
        setOpenModal((curr) => (curr === "settings" ? null : "settings"));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settings.keyboardShortcutsEnabled, openModal, showUnlockModal]);

  const applyLocale = (next: Locale) => {
    setLocale(next);
    try {
      localStorage.setItem("zpayai_locale", next);
    } catch {
      // ignore
    }
  };

  const dismissWelcome = () => {
    setShowWelcome(false);
    setShowSplash(false);
    try {
      localStorage.setItem("zpayai_onboarded_v1", "1");
      sessionStorage.setItem("zpayai_intro_seen", "1");
    } catch {
      // ignore
    }
  };

  const openImageLightbox = (src: string, name = "image.jpg") => {
    if (!src) return;
    setFullscreenArtifact({
      path: name,
      content: src,
      language: "image",
      source: "user",
    });
  };

  // Persist saved chats whenever a non-private chat updates
  const syncThreadIfSaved = useCallback(
    (threadId: string, nextMessages: ChatMessageItem[], privateFlag: boolean) => {
      if (privateFlag || nextMessages.length === 0) return;
      const firstUser = nextMessages.find((m) => m.role === "user")?.content || "New chat";
      const title = firstUser.replace(/\s+/g, " ").trim().slice(0, 42);
      const slimMessages = nextMessages.map((m) =>
        m.attachmentPreview && m.attachmentPreview.length > 24_000
          ? { ...m, attachmentPreview: undefined }
          : m
      );
      setSavedChats((prev) => {
        const filtered = prev.filter((c) => c.id !== threadId);
        const updated: SavedChatThread[] = [
          {
            id: threadId,
            title: title || "Chat",
            updatedAt: new Date().toISOString(),
            messages: slimMessages,
          },
          ...filtered,
        ].slice(0, 30);
        void saveChatsToStorage(updated, vaultKey);
        return updated;
      });
    },
    [vaultKey]
  );

  const handleToggleCurrentChatPrivacy = (makePrivate: boolean) => {
    setIsPrivateChat(makePrivate);
    if (makePrivate) {
      // Switch to Private (RAM-only, auto-deleted on close): remove from saved chats & IndexedDB
      setSavedChats((prev) => {
        const next = prev.filter((c) => c.id !== activeChatId);
        void saveChatsToStorage(next, vaultKey);
        return next;
      });
      void deleteChatAssets(activeChatId);
    } else if (messages.length > 0 || studioFiles.length > 0 || chatAttachments.length > 0) {
      syncThreadIfSaved(activeChatId, messages, false);
      void saveChatAssets({
        chatId: activeChatId,
        updatedAt: Date.now(),
        studioFiles,
        attachments: chatAttachments,
      });
    }
  };

  const handleOpenSavedChat = (thread: SavedChatThread) => {
    setActiveChatId(thread.id);
    setMessages(thread.messages);
    setIsPrivateChat(false);
    setActiveTab("workspace");
    setErrorBanner(null);
    setAttachedFile(null);

    // Restore this chat's persisted Studio files & media/attachments from IndexedDB!
    const fromMsgs = new Map<string, ArtifactFile>();
    for (const m of thread.messages) {
      for (const art of m.artifacts || []) {
        fromMsgs.set(art.path, art);
      }
    }
    void loadChatAssets(thread.id).then((assets) => {
      const mergedStudio = new Map(fromMsgs);
      for (const f of assets?.studioFiles || []) {
        mergedStudio.set(f.path, f);
      }
      const nextFiles = Array.from(mergedStudio.values());
      setStudioFiles(nextFiles);
      setSelectedStudioPath(nextFiles[0]?.path ?? null);
      const restoredAtts = assets?.attachments || [];
      setChatAttachments(restoredAtts);

      // Hydrate image previews in saved chat bubbles from IndexedDB so attached photos remain clickable & visible after reload!
      if (restoredAtts.length > 0) {
        setMessages((prev) =>
          prev.map((m) => {
            if (m.role !== "user" || m.attachmentPreview || !m.attachmentName) return m;
            const match = restoredAtts.find(
              (a) =>
                a.previewDataUrl &&
                (m.attachmentName === a.name || m.attachmentName?.startsWith(`${a.name} (`))
            );
            return match?.previewDataUrl ? { ...m, attachmentPreview: match.previewDataUrl } : m;
          })
        );
      }
    });
  };

  const handleDeleteSavedChat = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    void deleteChatAssets(threadId);
    setSavedChats((prev) => {
      const next = prev.filter((c) => c.id !== threadId);
      void saveChatsToStorage(next, vaultKey);
      return next;
    });
    if (threadId === activeChatId) {
      setActiveChatId(`chat_${Date.now()}`);
      setMessages([]);
      setStudioFiles([]);
      setSelectedStudioPath(null);
      setChatAttachments([]);
    }
  };

  const handleStartNewChat = (forcePrivate?: boolean) => {
    // If leaving a Private chat, wipe its RAM state immediately
    setActiveChatId(`chat_${Date.now()}`);
    setMessages([]);
    setStudioFiles([]);
    setSelectedStudioPath(null);
    setChatAttachments([]);
    setChatInput("");
    setAttachedFile(null);
    setChatMode("general");
    setUseAmazonSearch(settings.autoAmazonMode);
    setErrorBanner(null);
    setIsPrivateChat(Boolean(forcePrivate));
    setActiveTab("workspace");
    if (settings.autoFocusInput) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  };

  // Auto-persist Studio files & per-chat attachments into IndexedDB for non-Private chats
  useEffect(() => {
    if (isPrivateChat) return;
    if (studioFiles.length === 0 && chatAttachments.length === 0) return;
    void saveChatAssets({
      chatId: activeChatId,
      updatedAt: Date.now(),
      studioFiles,
      attachments: chatAttachments,
    });
  }, [activeChatId, isPrivateChat, studioFiles, chatAttachments]);

  // Built-in + Custom Skills helpers
  const builtinSkills = getBuiltinSkills(locale);
  const allSkills = [...customSkills, ...builtinSkills];
  const activeSkillPayloads = allSkills
    .filter((s) => enabledSkillIds.includes(s.id))
    .map((s) => ({ id: s.id, name: s.name, instruction: s.instruction }));

  const handleToggleSkill = (id: string) => {
    setEnabledSkillIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      saveSkillsState({ enabledIds: next, customSkills });
      return next;
    });
  };

  const handleAddCustomSkill = (input: { name: string; description: string; instruction: string }) => {
    const newSkill: AiSkill = {
      id: `custom_${Date.now().toString(36)}`,
      name: input.name,
      description: input.description,
      instruction: input.instruction,
      category: "custom",
      builtin: false,
    };
    const nextCustom = [newSkill, ...customSkills];
    const nextEnabled = [...enabledSkillIds, newSkill.id];
    setCustomSkills(nextCustom);
    setEnabledSkillIds(nextEnabled);
    saveSkillsState({ enabledIds: nextEnabled, customSkills: nextCustom });
  };

  const handleDeleteCustomSkill = (id: string) => {
    const nextCustom = customSkills.filter((s) => s.id !== id);
    const nextEnabled = enabledSkillIds.filter((x) => x !== id);
    setCustomSkills(nextCustom);
    setEnabledSkillIds(nextEnabled);
    saveSkillsState({ enabledIds: nextEnabled, customSkills: nextCustom });
  };

  const handleRemoveChatAttachment = (attId: string) => {
    setChatAttachments((prev) => {
      const next = prev.filter((a) => a.id !== attId);
      if (!isPrivateChat) {
        void saveChatAssets({
          chatId: activeChatId,
          updatedAt: Date.now(),
          studioFiles,
          attachments: next,
        });
      }
      return next;
    });
  };

  // Vault Password Actions
  const handleSetVaultPassword = async (password: string) => {
    const key = await setupVaultPassword(password, savedChats);
    setVaultKey(key);
    setVaultEnabled(true);
    setVaultLocked(false);
  };

  const handleDisableVaultPassword = () => {
    disableVaultPassword(savedChats);
    setVaultKey(null);
    setVaultEnabled(false);
    setVaultLocked(false);
  };

  const handleUnlockVault = async (password: string): Promise<boolean> => {
    const key = await unlockVaultWithPassword(password);
    if (!key) return false;
    setVaultKey(key);
    const decrypted = await loadChatsFromStorage<SavedChatThread>(key);
    setSavedChats(decrypted);
    setVaultLocked(false);
    return true;
  };

  const handleResetVault = () => {
    clearAllLocalVaultData();
    void clearAllChatAssets();
    setVaultKey(null);
    setVaultEnabled(false);
    setVaultLocked(false);
    setSavedChats([]);
    setMessages([]);
    setStudioFiles([]);
    setSelectedStudioPath(null);
    setChatAttachments([]);
  };

  const handleExportSavedChats = () => {
    const blob = new Blob([JSON.stringify(savedChats, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zpayai-chats-export.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const loadStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/status", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as StatusPayload;
        setStatus(data);
      }
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // ignore
    }
  };

  const createZcashSessionInvoice = async (
    modeOverride?: "testnet_sandbox" | "overpay_zec_load",
    enableAmazonFlag?: boolean
  ) => {
    const chosenMode = modeOverride ?? paymentMode;
    setErrorBanner(null);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          serviceId: enableAmazonFlag ? "private-shopping-agent" : "privacy-code-audit",
          paymentMode: chosenMode,
          loadAmountCents: chosenMode === "overpay_zec_load" ? 100 : 50,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Could not create Zcash invoice.");
        return null;
      }
      const inv = data as InvoicePayload;
      setSessionInvoice(inv);
      setZipInputUri(inv.invoice.zip321Uri);
      setShowUnlockModal(true);
      return inv;
    } catch (e) {
      setErrorBanner(e instanceof Error ? e.message : "Network error creating invoice.");
      return null;
    }
  };

  const executeChatTurn = async (args: {
    text: string;
    attachmentName?: string;
    attachmentSizeKb?: number;
    attachmentPreview?: string;
    attachmentPayload?: { name: string; content: string };
    mediaParts?: MediaInlinePart[];
    nextChatAttachments?: PersistedChatAttachment[];
    mode: string;
    enableAmazon: boolean;
    invoiceId: string;
    sessionToken?: string;
    spendAuthId?: string;
    priorMessages: ChatMessageItem[];
  }) => {
    const userMsg: ChatMessageItem = {
      id: `u_${Date.now()}`,
      role: "user",
      content: args.text,
      attachmentName: args.attachmentName,
      attachmentSizeKb: args.attachmentSizeKb,
      attachmentPreview: args.attachmentPreview,
    };
    const streamMsgId = `a_${Date.now()}`;
    const streamPlaceholder: ChatMessageItem = {
      id: streamMsgId,
      role: "assistant",
      content: "",
      images: [],
      streaming: true,
    };
    const nextHistory = [...args.priorMessages, userMsg];
    setMessages([...nextHistory, streamPlaceholder]);
    setSendingChat(true);
    setStreamStatus(null);
    setErrorBanner(null);

    // Combine current turn attachment + persisted per-chat memory (photos, videos, text docs)
    // so AI ALWAYS remembers uploaded media & files across follow-up turns in this chat!
    const memoryPool = args.nextChatAttachments ?? chatAttachments;
    const textAttachments: Array<{ name: string; content: string }> = [];
    const seenTextNames = new Set<string>();
    if (args.attachmentPayload) {
      textAttachments.push(args.attachmentPayload);
      seenTextNames.add(args.attachmentPayload.name);
    }
    for (let i = memoryPool.length - 1; i >= 0 && textAttachments.length < 6; i--) {
      const item = memoryPool[i];
      if (item.kind === "text" && item.content && !seenTextNames.has(item.name)) {
        textAttachments.push({ name: item.name, content: item.content });
        seenTextNames.add(item.name);
      }
    }

    const combinedMediaParts: MediaInlinePart[] = [];
    let mediaCharBudget = 0;
    const pushMedia = (parts?: MediaInlinePart[]) => {
      if (!parts) return;
      for (const mp of parts) {
        if (combinedMediaParts.length >= 10) break;
        if (mediaCharBudget + mp.dataBase64.length > 3_800_000) continue;
        mediaCharBudget += mp.dataBase64.length;
        combinedMediaParts.push(mp);
      }
    };
    pushMedia(args.mediaParts);
    // Always carry forward recent saved photos/video frames from this chat memory too (up to budget)!
    for (let i = memoryPool.length - 1; i >= 0 && combinedMediaParts.length < 10; i--) {
      const item = memoryPool[i];
      if (item.mediaParts && item.mediaParts.length > 0) {
        pushMedia(item.mediaParts);
      }
    }

    const controller = new AbortController();
    chatAbortRef.current = controller;
    userStoppedRef.current = false;
    const timeoutId = window.setTimeout(() => controller.abort(), 62_000);
    let streamedRaw = "";
    let streamedImages: Array<{ title: string; imageUrl: string; fullUrl: string; source: string }> = [];
    let finalPayload: Record<string, unknown> | null = null;
    let streamErrorText: string | null = null;

    try {
      const res = await fetch("/api/chat/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          invoiceId: args.invoiceId,
          sessionToken: args.sessionToken || sessionToken,
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
          attachments: textAttachments,
          mediaParts: combinedMediaParts.length > 0 ? combinedMediaParts : undefined,
          activeSkills: activeSkillPayloads,
          model: selectedModel,
          reasoningLevel,
          mode: args.mode,
          locale,
          useAmazonSearch: args.enableAmazon,
          useWebSearch,
          useFileGenerator,
          spendAuthorizationId: args.spendAuthId,
          byok:
            settings.byokGeminiKey || settings.byokOpenRouterKey
              ? {
                  geminiKey: settings.byokGeminiKey || undefined,
                  openrouterKey: settings.byokOpenRouterKey || undefined,
                }
              : undefined,
        }),
      });

      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!res.ok || !res.body || !ct.includes("text/event-stream")) {
        const rawText = await res.text();
        let data: Record<string, unknown> = {};
        try {
          data = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
        } catch {
          data = { error: `Unexpected server response (${res.status}). Please try again.` };
        }
        setMessages(args.priorMessages);
        setChatInput(args.text);
        setErrorBanner(
          String(
            data.error ||
              (locale === "ru"
                ? "Модель не вернула ответ вовремя. Попробуйте ещё раз или выберите Auto."
                : "Model did not return a response in time. Please retry or use Auto.")
          )
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let sseBuf = "";
      let currentEvent = "message";

      const handleSseLine = (line: string) => {
        if (line.startsWith("event:")) {
          currentEvent = line.slice(6).trim();
          return;
        }
        if (!line.startsWith("data:")) return;
        const rawJson = line.slice(5).trim();
        if (!rawJson) return;
        try {
          const payload = JSON.parse(rawJson) as Record<string, unknown>;
          if (currentEvent === "status" && typeof payload.label === "string") {
            setStreamStatus(payload.label);
          } else if (currentEvent === "images" && Array.isArray(payload.images)) {
            streamedImages = payload.images as Array<{
              title: string;
              imageUrl: string;
              fullUrl: string;
              source: string;
            }>;
            setMessages((prev) =>
              prev.map((m) => (m.id === streamMsgId ? { ...m, images: streamedImages } : m))
            );
          } else if (currentEvent === "delta" && typeof payload.text === "string") {
            streamedRaw += payload.text;
            const snapshot = streamedRaw;
            setMessages((prev) =>
              prev.map((m) => (m.id === streamMsgId ? { ...m, content: snapshot } : m))
            );
          } else if (currentEvent === "done") {
            finalPayload = payload;
          } else if (currentEvent === "error" && typeof payload.error === "string") {
            streamErrorText = payload.error;
          }
        } catch {
          // ignore malformed partial frame
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        sseBuf += decoder.decode(value, { stream: true });
        const lines = sseBuf.split("\n");
        sseBuf = lines.pop() || "";
        for (const rawLine of lines) {
          handleSseLine(rawLine.trim());
        }
      }
      if (sseBuf.trim()) handleSseLine(sseBuf.trim());

      if (streamErrorText || !finalPayload) {
        if (streamedRaw.trim()) {
          const partialMsg: ChatMessageItem = {
            id: streamMsgId,
            role: "assistant",
            content: streamedRaw.trim(),
            images: streamedImages,
            model: selectedModel,
            streaming: false,
          };
          const partialHistory = [...nextHistory, partialMsg];
          setMessages(partialHistory);
          syncThreadIfSaved(activeChatId, partialHistory, isPrivateChat);
        } else {
          setMessages(args.priorMessages);
          setChatInput(args.text);
        }
        if (streamErrorText) setErrorBanner(streamErrorText);
        return;
      }

      const data = finalPayload as Record<string, unknown>;
      const incomingArtifacts: ArtifactFile[] = Array.isArray(data.artifacts)
        ? (data.artifacts as ArtifactFile[])
        : [];
      const incomingPlan: AgentPlanStep[] = Array.isArray(data.planSteps)
        ? (data.planSteps as AgentPlanStep[])
        : [];
      const incomingWebSources: Array<{ title: string; url: string; snippet: string }> =
        Array.isArray(data.webSources) ? data.webSources : [];
      const incomingImages: Array<{ title: string; imageUrl: string; fullUrl: string; source: string }> =
        Array.isArray(data.images) ? data.images : streamedImages;

      // Save any AI-generated image into per-chat IndexedDB memory so follow-up turns remember it!
      const generatedImgs = incomingImages.filter(
        (img) => img.source.startsWith("ai-generated") && img.imageUrl.startsWith("data:image/")
      );
      if (generatedImgs.length > 0) {
        const newEntries: PersistedChatAttachment[] = generatedImgs.map((img, idx) => {
          const mime = img.imageUrl.match(/^data:(image\/[^;]+);base64,/i)?.[1] || "image/png";
          const b64 = img.imageUrl.slice(img.imageUrl.indexOf(",") + 1);
          const safeName = `ai_generated_${Date.now().toString(36)}_${idx}.${mime.includes("jpeg") ? "jpg" : "png"}`;
          return {
            id: `att_gen_${Date.now().toString(36)}_${idx}`,
            name: safeName,
            kind: "image",
            content: `[AI Generated: ${img.title}]`,
            sizeKb: Math.max(1, Math.round((b64.length * 0.75) / 1024)),
            previewDataUrl: img.imageUrl,
            mediaBadge: "AI Generated",
            mediaParts: [{ mimeType: mime, dataBase64: b64, label: `AI Generated: ${img.title}` }],
            addedAt: Date.now(),
          };
        });
        setChatAttachments((prev) => [...prev, ...newEntries].slice(-60));
      }

      if (incomingArtifacts.length > 0) {
        setStudioFiles((prev) => {
          const map = new Map(prev.map((f) => [f.path, f]));
          for (const f of incomingArtifacts) map.set(f.path, f);
          return Array.from(map.values());
        });
        setSelectedStudioPath(incomingArtifacts[0].path);
        if (typeof window === "undefined" || window.innerWidth >= 1024) {
          openRightToolTab("studio");
        }
      }

      const stepsList: AgentStepTrace[] = Array.isArray(data.agentSteps) ? data.agentSteps : [];
      if (stepsList.length > 0 || incomingArtifacts.length > 0) {
        const newActivity: AgentActivityItem[] = [
          ...stepsList.map((s) => ({
            id: `${s.orderId}_${s.step}`,
            title: s.name,
            detail: s.costCents > 0 ? formatUsd(s.costCents) : "Free",
            status: "done" as const,
          })),
          ...(incomingArtifacts.length > 0
            ? [
                {
                  id: `art_${Date.now()}`,
                  title: `Generated ${incomingArtifacts.length} file(s)`,
                  detail: ".zip ready",
                  status: "done" as const,
                },
              ]
            : []),
        ];
        setActivityLog((prev) => [...newActivity, ...prev].slice(0, 20));
      }

      const aiMsg: ChatMessageItem = {
        id: streamMsgId,
        role: "assistant",
        content: String(data.output || streamedRaw || ""),
        model: String(data.model || selectedModel),
        chargedCents: typeof data.chargedCents === "number" ? data.chargedCents : 0,
        elapsedMs: typeof data.elapsedMs === "number" ? data.elapsedMs : undefined,
        refinedPrompt: typeof data.refinedPrompt === "string" ? data.refinedPrompt : null,
        liveOverpay: Boolean(data.liveOverpay),
        products: Array.isArray(data.products) ? data.products : [],
        images: incomingImages,
        webSources: incomingWebSources,
        artifacts: incomingArtifacts,
        planSteps: incomingPlan,
        agentSteps: stepsList,
        receipt: data.receipt as Record<string, unknown> | undefined,
        streaming: false,
      };
      const completedHistory = [...nextHistory, aiMsg];
      setMessages(completedHistory);
      syncThreadIfSaved(activeChatId, completedHistory, isPrivateChat);
      void loadStatus();
    } catch (e) {
      // If user clicked Stop and we already streamed partial text/images, KEEP them cleanly!
      if (userStoppedRef.current && (streamedRaw.trim() || streamedImages.length > 0)) {
        const stoppedMsg: ChatMessageItem = {
          id: streamMsgId,
          role: "assistant",
          content: streamedRaw.trim() || (locale === "ru" ? "Генерация остановлена." : "Generation stopped."),
          images: streamedImages,
          model: selectedModel,
          streaming: false,
        };
        const stoppedHistory = [...nextHistory, stoppedMsg];
        setMessages(stoppedHistory);
        syncThreadIfSaved(activeChatId, stoppedHistory, isPrivateChat);
      } else if (userStoppedRef.current) {
        setMessages(args.priorMessages);
        setChatInput(args.text);
      } else {
        setMessages(args.priorMessages);
        setChatInput(args.text);
        const isNetworkDrop =
          e instanceof TypeError && /failed to fetch|networkerror/i.test(e.message);
        const msg =
          e instanceof Error && e.name === "AbortError"
            ? locale === "ru"
              ? "Превышено время ожидания. Кредиты Overpay возвращаются автоматически — попробуйте снова."
              : "Request timed out. Unused Overpay credits are refunded automatically — please retry."
            : isNetworkDrop
              ? locale === "ru"
                ? "Соединение с сервером прервалось (таймаут шлюза). Нажмите Отправить ещё раз или выберите Gemini 3.5 Flash Lite."
                : "Server connection timed out. Please retry or select Gemini 3.5 Flash Lite for instant 65K builds."
              : e instanceof Error
                ? e.message
                : "Network error sending message.";
        setErrorBanner(msg);
      }
    } finally {
      window.clearTimeout(timeoutId);
      chatAbortRef.current = null;
      setStreamStatus(null);
      setSendingChat(false);
    }
  };

  const handleStopStreaming = () => {
    userStoppedRef.current = true;
    chatAbortRef.current?.abort();
  };

  const handleSendMessage = async (overridePrompt?: string) => {
    if (sendingChat) return;
    const rawText = (overridePrompt ?? chatInput).trim();
    const visibleText =
      rawText ||
      (attachedFile
        ? locale === "ru"
          ? `Проанализируй прикреплённый файл: ${attachedFile.name}`
          : locale === "kz"
            ? `Тіркелген файлды талда: ${attachedFile.name}`
            : `Analyze the attached file: ${attachedFile.name}`
        : "");

    if (!visibleText) return;

    // Keep raw file content OUT of the visible chat bubble — save into per-chat memory (IndexedDB)
    // so AI remembers this photo/video/document across ALL follow-up questions in this chat!
    const attachmentPayload =
      attachedFile && !attachedFile.mediaParts?.length
        ? { name: attachedFile.name, content: attachedFile.content }
        : undefined;
    const mediaPartsPayload = attachedFile?.mediaParts;
    const fileLabel = attachedFile?.mediaBadge
      ? `${attachedFile.name} (${attachedFile.mediaBadge})`
      : attachedFile?.name;
    const fileSizeKb =
      attachedFile?.sizeKb ??
      (attachedFile ? Math.max(1, Math.round(attachedFile.content.length / 1024)) : undefined);
    const filePreview = attachedFile?.imagePreview;

    let updatedChatAttachments = chatAttachments;
    if (attachedFile) {
      const isVid = Boolean(
        attachedFile.mediaParts?.some(
          (m) => m.mimeType.startsWith("video/") || /video frame/i.test(m.label || "")
        )
      );
      const newEntry: PersistedChatAttachment = {
        id: `att_${Date.now().toString(36)}`,
        name: attachedFile.name,
        kind: attachedFile.mediaParts?.length ? (isVid ? "video" : "image") : "text",
        content: attachedFile.content,
        sizeKb: fileSizeKb,
        previewDataUrl: attachedFile.imagePreview,
        mediaBadge: attachedFile.mediaBadge,
        mediaParts: attachedFile.mediaParts,
        addedAt: Date.now(),
      };
      updatedChatAttachments = [
        ...chatAttachments.filter((a) => a.name !== newEntry.name),
        newEntry,
      ].slice(-60);
      setChatAttachments(updatedChatAttachments);
    }

    if (!overridePrompt) setChatInput("");
    setAttachedFile(null);

    if (sessionUnlocked && sessionInvoice) {
      await executeChatTurn({
        text: visibleText,
        attachmentName: fileLabel,
        attachmentSizeKb: fileSizeKb,
        attachmentPreview: filePreview,
        attachmentPayload,
        mediaParts: mediaPartsPayload,
        nextChatAttachments: updatedChatAttachments,
        mode: chatMode,
        enableAmazon: useAmazonSearch,
        invoiceId: sessionInvoice.invoice.invoiceId,
        sessionToken,
        spendAuthId: activeSpendSession?.id,
        priorMessages: messages,
      });
      return;
    }

    setPendingTurn({
      text: visibleText,
      attachmentName: fileLabel,
      attachmentSizeKb: fileSizeKb,
      attachmentPreview: filePreview,
      attachmentPayload,
      mediaParts: mediaPartsPayload,
      mode: chatMode,
      enableAmazon: useAmazonSearch,
    });
    if (!sessionInvoice) {
      await createZcashSessionInvoice(undefined, useAmazonSearch);
    } else {
      setShowUnlockModal(true);
    }
  };

  const handleConfirmUnlockAndSend = async () => {
    if (!sessionInvoice) return;
    setErrorBanner(null);
    setConfirmingUnlock(true);
    try {
      const res = await fetch(`/api/invoices/${sessionInvoice.invoice.invoiceId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          simulateSandbox: sessionInvoice.invoice.paymentMode === "testnet_sandbox",
          testnetTxid: testnetTxid.trim() || undefined,
          invoiceToken: sessionInvoice.invoiceToken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Confirmation failed.");
        return;
      }
      if (!data.paid) {
        setErrorBanner(data.message || "Waiting for Zcash on-chain confirmations.");
        return;
      }

      let openedSessionId = activeSpendSession?.id;
      if (status?.overpay.connected && !openedSessionId) {
        try {
          const sRes = await fetch("/api/spend-sessions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "open",
              capCents: settings.spendSessionCapCents,
              expiresInSeconds: 3600,
            }),
          });
          if (sRes.ok) {
            const sData = await sRes.json();
            if (sData.session?.id) {
              setActiveSpendSession(sData.session);
              openedSessionId = sData.session.id;
            }
          }
        } catch {
          // non-blocking
        }
      }

      const confirmedSessionToken =
        typeof data.sessionToken === "string" ? data.sessionToken : undefined;
      setSessionToken(confirmedSessionToken);
      setSessionUnlocked(true);
      setShowUnlockModal(false);

      if (pendingTurn) {
        const toSend = pendingTurn;
        setPendingTurn(null);
        await executeChatTurn({
          text: toSend.text,
          attachmentName: toSend.attachmentName,
          attachmentSizeKb: toSend.attachmentSizeKb,
          attachmentPreview: toSend.attachmentPreview,
          attachmentPayload: toSend.attachmentPayload,
          mediaParts: toSend.mediaParts,
          mode: toSend.mode,
          enableAmazon: toSend.enableAmazon,
          invoiceId: sessionInvoice.invoice.invoiceId,
          sessionToken: confirmedSessionToken,
          spendAuthId: openedSessionId,
          priorMessages: messages,
        });
      }
    } catch (e) {
      setErrorBanner(e instanceof Error ? e.message : "Failed to unlock session.");
    } finally {
      setConfirmingUnlock(false);
    }
  };

  const handlePanicWipe = async () => {
    const sid = activeSpendSession?.id;
    setMessages([]);
    setChatInput("");
    setAttachedFile(null);
    setPendingTurn(null);
    setSessionUnlocked(false);
    setSessionInvoice(null);
    setSessionToken(undefined);
    setActiveSpendSession(null);
    setChatMode("general");
    setErrorBanner(null);

    if (sid) {
      try {
        await fetch("/api/spend-sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "close", sessionId: sid }),
        });
      } catch {
        // ignore
      }
    }
  };

  const extractBinaryFile = async (
    file: File
  ): Promise<{ text: string; sha256Short: string } | null> => {
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/extract-file", { method: "POST", body: form });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Could not extract document.");
        return null;
      }
      return {
        text: String(data.text || ""),
        sha256Short: String(data.sha256Short || "local"),
      };
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "File extraction failed.");
      return null;
    }
  };

  const ingestUploadedFile = async (file: File) => {
    setErrorBanner(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const safePath = sanitizeArtifactPath(file.name) || file.name;

    const sizeKb = Math.max(1, Math.round(file.size / 1024));

    if (ext === "pdf" || ext === "docx") {
      const extracted = await extractBinaryFile(file);
      if (!extracted) return;
      setAttachedFile({
        name: file.name,
        content: extracted.text.slice(0, 14000),
        sha256Short: extracted.sha256Short,
        sizeKb,
      });
      setStudioFiles((prev) => [
        { path: safePath, content: extracted.text, language: "text", source: "user" },
        ...prev.filter((f) => f.path !== safePath),
      ]);
      return;
    }

    if (["png", "jpg", "jpeg", "webp", "mp4", "webm", "mov", "m4v"].includes(ext)) {
      const isVideo = ["mp4", "webm", "mov", "m4v"].includes(ext) || file.type.startsWith("video/");
      const maxBytes = isVideo ? 250 * 1024 * 1024 : 30 * 1024 * 1024;
      if (file.size > maxBytes) {
        setErrorBanner(
          isVideo
            ? locale === "ru"
              ? "Видео превышает лимит 250 МБ."
              : "Video exceeds the 250 MB limit."
            : locale === "ru"
              ? "Изображение превышает лимит 30 МБ."
              : "Image exceeds the 30 MB limit."
        );
        return;
      }
      setPreparingMedia(true);
      setErrorBanner(null);
      try {
        const prepared = await prepareUploadedMedia(file);
        const hash = await computeBrowserSha256(prepared.previewDataUrl.slice(0, 2000));
        setAttachedFile({
          name: file.name,
          content: `[${prepared.summaryBadge}]`,
          sha256Short: hash.slice(0, 12),
          sizeKb,
          imagePreview: prepared.previewDataUrl,
          mediaBadge: prepared.summaryBadge,
          mediaParts: prepared.mediaParts,
        });
        if (!isVideo) {
          setStudioFiles((prev) => [
            { path: safePath, content: prepared.previewDataUrl, language: "image", source: "user" },
            ...prev.filter((f) => f.path !== safePath),
          ]);
        }
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : locale === "ru"
              ? "Не удалось обработать фото/видео в браузере."
              : "Could not process photo/video in browser."
        );
      } finally {
        setPreparingMedia(false);
      }
      return;
    }

    if (file.size > 2_000_000) {
      setErrorBanner(
        locale === "ru"
          ? "Текстовый файл превышает лимит 2 МБ."
          : "Text/code file exceeds the 2 MB limit."
      );
      return;
    }
    const text = await file.text();
    const trimmed = text.slice(0, 14000);
    const hash = await computeBrowserSha256(trimmed);
    setAttachedFile({ name: file.name, content: trimmed, sha256Short: hash.slice(0, 12), sizeKb });
    setStudioFiles((prev) => [
      {
        path: safePath,
        content: text.slice(0, 120000),
        language: inferLanguageFromPath(safePath),
        source: "user",
      },
      ...prev.filter((f) => f.path !== safePath),
    ]);
  };

  const ingestFileList = async (files: FileList | File[]) => {
    const arr = Array.from(files).slice(0, 12);
    if (arr.length === 0) return;
    if (arr.length === 1) {
      await ingestUploadedFile(arr[0]);
      return;
    }
    // Multi-file upload: process earlier files straight into per-chat IndexedDB memory, and attach the last one cleanly!
    for (let i = 0; i < arr.length - 1; i++) {
      const f = arr[i];
      const ext = f.name.split(".").pop()?.toLowerCase() || "";
      const sizeKb = Math.max(1, Math.round(f.size / 1024));
      if (["png", "jpg", "jpeg", "webp", "mp4", "webm", "mov", "m4v"].includes(ext)) {
        const isVideo = ["mp4", "webm", "mov", "m4v"].includes(ext) || f.type.startsWith("video/");
        if (f.size <= (isVideo ? 250 : 30) * 1024 * 1024) {
          setPreparingMedia(true);
          try {
            const prepared = await prepareUploadedMedia(f);
            const entry: PersistedChatAttachment = {
              id: `att_${Date.now().toString(36)}_${i}`,
              name: f.name,
              kind: isVideo ? "video" : "image",
              content: `[${prepared.summaryBadge}]`,
              sizeKb,
              previewDataUrl: prepared.previewDataUrl,
              mediaBadge: prepared.summaryBadge,
              mediaParts: prepared.mediaParts,
              addedAt: Date.now(),
            };
            setChatAttachments((prev) => [...prev.filter((a) => a.name !== entry.name), entry].slice(-60));
          } catch {
            // ignore single broken item in batch
          } finally {
            setPreparingMedia(false);
          }
        }
      } else if (ext === "pdf" || ext === "docx") {
        const extracted = await extractBinaryFile(f);
        if (extracted) {
          const entry: PersistedChatAttachment = {
            id: `att_${Date.now().toString(36)}_${i}`,
            name: f.name,
            kind: "text",
            content: extracted.text.slice(0, 14000),
            sizeKb,
            addedAt: Date.now(),
          };
          setChatAttachments((prev) => [...prev.filter((a) => a.name !== entry.name), entry].slice(-60));
        }
      } else if (f.size <= 2_000_000) {
        const txt = await f.text();
        const entry: PersistedChatAttachment = {
          id: `att_${Date.now().toString(36)}_${i}`,
          name: f.name,
          kind: "text",
          content: txt.slice(0, 14000),
          sizeKb,
          addedAt: Date.now(),
        };
        setChatAttachments((prev) => [...prev.filter((a) => a.name !== entry.name), entry].slice(-60));
      }
    }
    await ingestUploadedFile(arr[arr.length - 1]);
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    void ingestFileList(files);
    e.target.value = "";
  };

  const handleDownloadReceipt = (receipt?: Record<string, unknown>) => {
    if (!receipt) return;
    const blob = new Blob([JSON.stringify(receipt, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `zpayai-receipt-${String(receipt.receiptId || "chat")}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifyFromMessage = (msg: ChatMessageItem) => {
    if (!msg.receipt) return;
    setReceiptJsonInput(JSON.stringify(msg.receipt, null, 2));
    setReceiptAnswerInput(msg.content);
    setReceiptVerifyResult(null);
    setReceiptVerifyError(null);
    setZipMode("receipt");
    setActiveTab("payQr");
  };

  const handleReceiptFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setReceiptJsonInput(String(reader.result || ""));
      setReceiptVerifyError(null);
      setReceiptVerifyResult(null);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleVerifyReceipt = async () => {
    setReceiptVerifyError(null);
    setReceiptVerifyResult(null);
    try {
      const parsed = JSON.parse(receiptJsonInput) as Record<string, unknown>;
      const expectedHash = String(parsed.outputCommitmentSha256 || "").trim();
      if (!expectedHash) {
        setReceiptVerifyError("Receipt JSON does not contain outputCommitmentSha256.");
        return;
      }
      const actualHash = await computeBrowserSha256(receiptAnswerInput);
      setReceiptVerifyResult({
        valid: actualHash.toLowerCase() === expectedHash.toLowerCase(),
        expectedHash,
        actualHash,
      });
    } catch {
      setReceiptVerifyError("Invalid JSON format.");
    }
  };

  const handleSpendSessionAction = async (action: "open" | "close") => {
    setErrorBanner(null);
    setSessionBusy(true);
    try {
      const res = await fetch("/api/spend-sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "open"
            ? { action: "open", capCents: settings.spendSessionCapCents, expiresInSeconds: 3600 }
            : { action: "close", sessionId: activeSpendSession?.id }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || "Spend session request failed.");
        return;
      }
      if (action === "open") {
        setActiveSpendSession(data.session);
      } else {
        setActiveSpendSession(null);
      }
    } finally {
      setSessionBusy(false);
    }
  };

  const handleInspectZip321 = async () => {
    setZipInspectError(null);
    setZipInspectResult(null);
    try {
      const res = await fetch("/api/zip321/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          zipMode === "parse"
            ? { mode: "parse", uri: zipInputUri }
            : {
                mode: "build",
                address: zipAddr,
                amount: zipAmount,
                memo: zipMemo,
                label: zipLabel,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setZipInspectError(data.error || "Invalid ZIP-321 input.");
        return;
      }
      setZipInspectResult(data);
    } catch (e) {
      setZipInspectError(e instanceof Error ? e.message : "Inspector failed.");
    }
  };

  const addRightTab = (kind: RightTabKind = "launcher", payload?: { url?: string; query?: string }) => {
    const id = `rtab_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const defaultTitle =
      kind === "browser"
        ? payload?.url
          ? payload.url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 24)
          : locale === "en"
            ? "Browser"
            : "Браузер"
        : kind === "studio"
          ? "Studio"
          : kind === "sideQuestion"
            ? locale === "en"
              ? "Side Q"
              : locale === "ru"
                ? "Вопрос"
                : "Сұрақ"
            : kind === "plugins"
              ? locale === "en"
                ? "Plugins"
                : locale === "ru"
                  ? "Плагины"
                  : "Плагиндер"
              : locale === "en"
                ? "New tab"
                : locale === "ru"
                  ? "Новая вкладка"
                  : "Жаңа қойынды";
    const tab: RightWorkspaceTab = {
      id,
      kind,
      title: defaultTitle,
      url: payload?.url,
      query: payload?.query,
    };
    setRightTabs((prev) => [...prev, tab]);
    setActiveRightTabId(id);
    setBrowserOpen(true);
  };

  const openRightToolTab = (kind: RightTabKind, payload?: { url?: string; query?: string }) => {
    if (kind === "studio" || kind === "plugins" || kind === "sideQuestion") {
      const existing = rightTabs.find((t) => t.kind === kind);
      if (existing) {
        setActiveRightTabId(existing.id);
        setBrowserOpen(true);
        return;
      }
    }
    addRightTab(kind, payload);
  };

  const closeRightTab = (tabId: string) => {
    setRightTabs((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((t) => t.id !== tabId);
      if (activeRightTabId === tabId) {
        setActiveRightTabId(filtered[filtered.length - 1].id);
      }
      return filtered;
    });
  };

  const updateRightTab = (tabId: string, patch: Partial<RightWorkspaceTab>) => {
    setRightTabs((prev) => prev.map((t) => (t.id === tabId ? { ...t, ...patch } : t)));
  };

  const openUrlInSideBrowser = (targetUrl: string) => {
    addRightTab("browser", { url: targetUrl });
  };

  const handleRunSideQuestion = async (question: string): Promise<string> => {
    if (!sessionUnlocked || !sessionInvoice) {
      setShowUnlockModal(true);
      if (!sessionInvoice) {
        await createZcashSessionInvoice(undefined, false);
      }
      return locale === "ru"
        ? "Сначала подтвердите Zcash-сессию в появившемся окне, чтобы задать боковой вопрос."
        : locale === "kz"
          ? "Алдымен ашылған терезеде Zcash сессиясын растаңыз."
          : "Please unlock your Zcash session in the modal first to run a side question.";
    }
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: sessionInvoice.invoice.invoiceId,
          messages: [{ role: "user", content: question }],
          model: selectedModel,
          mode: "general",
          locale,
          useAmazonSearch: false,
          useWebSearch,
          useFileGenerator: false,
          spendAuthorizationId: activeSpendSession?.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) return data.error || "Side question failed.";
      void loadStatus();
      return String(data.output || "");
    } catch (e) {
      return e instanceof Error ? e.message : "Network error.";
    }
  };

  const overpayConnected = status?.overpay.connected ?? false;
  const coreBalanceCents = status?.overpay.coreBalanceCents;
  const estRunwayCalls =
    coreBalanceCents !== null && coreBalanceCents !== undefined
      ? Math.floor(coreBalanceCents / 2)
      : null;

  const navItems: Array<{ key: TabKey; label: string; icon: typeof MessageSquare }> = [
    { key: "workspace", label: t.sidebar.workspace, icon: MessageSquare },
    { key: "treasury", label: t.sidebar.treasury, icon: Wallet },
    { key: "payQr", label: t.sidebar.payQr, icon: QrCode },
  ];

  if (vaultLocked) {
    return (
      <VaultLockScreen
        locale={locale}
        onUnlock={handleUnlockVault}
        onResetVault={handleResetVault}
      />
    );
  }

  return (
    <div className="relative flex h-[100dvh] w-full overflow-hidden text-[var(--text-primary)]">
      {/* Interactive Cursor / Swipe / AI-Thinking Ambient Background */}
      <AmbientBackground
        mode={settings.ambientMotion}
        isThinking={sendingChat || confirmingUnlock}
        accentColor={settings.accentColor}
        resolvedTheme={resolvedTheme}
      />

      {/* First-Time Swipeable Welcome Overlay (with built-in 8-language picker) */}
      {showWelcome && (
        <WelcomeScreen
          locale={locale}
          theme={resolvedTheme}
          onChangeLocale={applyLocale}
          onToggleTheme={(next) =>
            updateSettings({
              theme: next,
              customBg: "",
              customFg: "",
              stylePreset: next === "dark" ? "obsidian-gold" : "warm-paper",
            })
          }
          onDismiss={dismissWelcome}
        />
      )}

      {/* Returning-User Styling-Aware Branded Splash Loader (~1.4s + Particle Dissolve) */}
      {showSplash && !showWelcome && (
        <SplashLoader
          theme={resolvedTheme}
          accentColor={settings.accentColor}
          onDone={() => setShowSplash(false)}
        />
      )}

      {/* ===================================================================== */}
      {/* SMOOTHLY ANIMATED COLLAPSIBLE + RESIZABLE LEFT SIDEBAR (100% STATIC!) */}
      {/* ===================================================================== */}
      <div
        style={{ width: sidebarOpen ? `${settings.sidebarWidth}px` : "0px" }}
        className={`relative z-10 hidden h-full shrink-0 overflow-hidden md:block ${
          draggingPane === "sidebar"
            ? ""
            : "transition-[width,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        } ${sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        <aside
          style={{ width: `${settings.sidebarWidth}px` }}
          className="theme-surface flex h-full flex-col border-r border-[var(--border-main)] bg-[var(--bg-sidebar)]/92 px-3.5 py-4 backdrop-blur-md"
        >
          {/* Minimalist Logo-Only Top Bar (Antigravity Style) */}
          <div className="shrink-0">
            <div className="mb-4 flex items-center justify-between px-1">
              <button
                onClick={() => setActiveTab("workspace")}
                title="ZPayAI"
                aria-label="ZPayAI"
                className="flex items-center rounded-xl p-0.5 transition hover:scale-105"
              >
                <ZPayLogo size={32} />
              </button>
              <button
                onClick={() => setSidebarOpen(false)}
                title={ex.toggleSidebar}
                aria-label={ex.toggleSidebar}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={() => handleStartNewChat()}
              className="theme-surface mb-4 flex w-full items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3.5 py-2 text-[13px] font-semibold text-[var(--text-primary)] transition hover:border-[var(--text-primary)]"
            >
              <Plus className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{t.sidebar.newChat}</span>
            </button>

            {/* 3 Clean Primary Sections (History merged into Balance!) */}
            <nav aria-label="Sidebar navigation" className="space-y-0.5">
              {navItems.map(({ key, label, icon: Icon }) => {
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    onClick={() => setActiveTab(key)}
                    className={`theme-surface flex w-full items-center gap-2.5 rounded-full px-3.5 py-2 text-[13.5px] transition ${
                      active
                        ? "bg-[var(--bg-pill-active)] font-semibold text-[var(--text-primary)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]"
                        : "font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-pill-active)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon
                      className={`h-[16px] w-[16px] ${
                        active ? "text-[var(--accent-gold)]" : "text-[var(--text-secondary)]"
                      }`}
                    />
                    <span>{label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Saved Chats List right below Balance & Pay/QR (Antigravity style!) */}
          <div className="mt-4 flex min-h-0 flex-1 flex-col border-t border-[var(--border-main)] pt-3">
            <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <span>{ex.chatsHeading}</span>
              {vaultEnabled && <Lock className="h-3 w-3 text-[var(--accent-green)]" />}
            </div>

            <div className="min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-0.5">
              {isPrivateChat && messages.length > 0 && (
                <button
                  onClick={() => setActiveTab("workspace")}
                  className="flex w-full items-center gap-2 rounded-xl bg-[var(--bg-pill-active)] px-2.5 py-2 text-left text-[12px] font-medium text-[var(--text-primary)]"
                >
                  <EyeOff className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />
                  <span className="truncate">{ex.privateMode}</span>
                </button>
              )}

              {savedChats.length === 0 ? (
                <div className="px-2 py-2 text-[11.5px] text-[var(--text-muted)]">
                  {ex.noSavedChats}
                </div>
              ) : (
                savedChats.map((thread) => {
                  const isCurrent =
                    !isPrivateChat && activeTab === "workspace" && thread.id === activeChatId;
                  return (
                    <div
                      key={thread.id}
                      onClick={() => handleOpenSavedChat(thread)}
                      className={`group flex cursor-pointer items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-[12.5px] transition ${
                        isCurrent
                          ? "bg-[var(--bg-pill-active)] font-semibold text-[var(--text-primary)]"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-pill-active)]/60 hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="truncate">{thread.title}</span>
                      <button
                        onClick={(e) => handleDeleteSavedChat(thread.id, e)}
                        aria-label="Delete chat"
                        className="shrink-0 opacity-0 transition group-hover:opacity-100 hover:text-red-500"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottom Controls: Styling + Settings + Theme + Language + Help/Privacy */}
          <div className="shrink-0 space-y-2 border-t border-[var(--border-main)] pt-3">
            {/* Dedicated Skills + Styling Studio + Full Settings Buttons */}
            <div className="space-y-0.5">
              <button
                onClick={() => setOpenModal("skills")}
                className="flex w-full items-center justify-between gap-2 rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-pill-active)]"
              >
                <span className="flex items-center gap-2.5">
                  <Wand2 className="h-4 w-4 text-[var(--accent-gold)]" />
                  <span>{locale === "ru" ? "Скиллы" : locale === "kz" ? "Дағдылар" : "Skills"}</span>
                </span>
                {enabledSkillIds.length > 0 && (
                  <span className="rounded-full bg-[var(--accent-gold-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
                    {enabledSkillIds.length}
                  </span>
                )}
              </button>
              <button
                onClick={() => setOpenModal("styling")}
                className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-pill-active)]"
              >
                <Palette className="h-4 w-4 text-[var(--accent-gold)]" />
                <span>{ex.styling}</span>
              </button>
              <button
                onClick={() => setOpenModal("settings")}
                className="flex w-full items-center gap-2.5 rounded-full px-3 py-1.5 text-[13px] font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-pill-active)]"
              >
                <Settings className="h-4 w-4 text-[var(--text-secondary)]" />
                <span>{ex.settings}</span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 px-1.5">
              {/* Animated Sun / Moon Theme Switch */}
              <div
                role="group"
                aria-label="Theme switcher"
                className="theme-surface relative grid w-[62px] grid-cols-2 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5"
              >
                <span
                  style={{
                    transform: resolvedTheme === "dark" ? "translateX(100%)" : "translateX(0%)",
                  }}
                  className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-[var(--accent-gold-soft)] transition-transform duration-300 ease-out"
                />
                <button
                  aria-label={t.sidebar.lightTheme}
                  onClick={() =>
                    updateSettings({
                      theme: "light",
                      customBg: "",
                      customFg: "",
                      stylePreset: "warm-paper",
                    })
                  }
                  className="relative z-10 flex h-6 items-center justify-center text-[var(--text-primary)]"
                >
                  <Sun className="h-3.5 w-3.5" />
                </button>
                <button
                  aria-label={t.sidebar.darkTheme}
                  onClick={() =>
                    updateSettings({
                      theme: "dark",
                      customBg: "",
                      customFg: "",
                      stylePreset: "obsidian-gold",
                    })
                  }
                  className="relative z-10 flex h-6 items-center justify-center text-[var(--text-primary)]"
                >
                  <Moon className="h-3.5 w-3.5" />
                </button>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--text-muted)]">v1.0</span>
            </div>

            <div className="flex items-center justify-between px-2 pt-0.5 text-[12px] text-[var(--text-secondary)]">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setOpenModal("help")}
                  className="hover:text-[var(--text-primary)]"
                >
                  {t.sidebar.help}
                </button>
                <button
                  onClick={() => setOpenModal("privacy")}
                  className="hover:text-[var(--text-primary)]"
                >
                  {t.sidebar.privacyPolicy}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>
      {/* Draggable Sidebar Resize Splitter */}
      {sidebarOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={(e) => {
            e.preventDefault();
            setDraggingPane("sidebar");
          }}
          onDoubleClick={() => updateSettings({ sidebarWidth: 256 })}
          className={`resize-handle z-20 hidden md:block ${
            draggingPane === "sidebar" ? "dragging" : ""
          }`}
        />
      )}

      {/* ===================================================================== */}
      {/* MOBILE SLIDE-OVER NAVIGATION & SAVED CHATS DRAWER (< 768px)           */}
      {/* ===================================================================== */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile menu"
          onClick={() => setMobileMenuOpen(false)}
          className="animate-backdrop fixed inset-0 z-50 flex bg-black/50 backdrop-blur-xs md:hidden"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="animate-drawer-left theme-surface flex h-[100dvh] w-[min(84vw,300px)] flex-col border-r border-[var(--border-main)] bg-[var(--bg-sidebar)] px-3.5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
          >
            {/* Top Logo + Close */}
            <div className="mb-3 flex shrink-0 items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <ZPayLogo size={28} />
                <span className="text-[15px] font-bold tracking-tight">ZPayAI</span>
              </div>
              <button
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <button
              onClick={() => {
                handleStartNewChat();
                setMobileMenuOpen(false);
              }}
              className="theme-surface mb-3 flex min-h-[42px] w-full shrink-0 items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3.5 py-2 text-[13.5px] font-semibold text-[var(--text-primary)]"
            >
              <Plus className="h-4 w-4 text-[var(--accent-gold)]" />
              <span>{t.sidebar.newChat}</span>
            </button>

            {/* Single Clean Private (Ephemeral RAM) Toggle inside Mobile Drawer */}
            <div className="mb-3 shrink-0 space-y-2 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-2.5">
              <button
                onClick={() => handleToggleCurrentChatPrivacy(!isPrivateChat)}
                className={`flex min-h-[36px] w-full items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[12px] font-semibold transition ${
                  isPrivateChat
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <EyeOff className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {locale === "ru"
                      ? "Приватный чат (автоудаление)"
                      : locale === "kz"
                        ? "Құпия чат (авто-өшіру)"
                        : "Private chat (auto-delete)"}
                  </span>
                </span>
                <span className="font-mono text-[10.5px] uppercase opacity-80">
                  {isPrivateChat ? "ON" : "OFF"}
                </span>
              </button>
              {sessionUnlocked && (
                <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-green)]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-green)]" />
                    {activeSpendSession
                      ? `${formatUsd(activeSpendSession.cap_cents ?? settings.spendSessionCapCents)} ${ex.capSuffix}`
                      : t.chat.sessionActive}
                  </span>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handlePanicWipe();
                    }}
                    className="inline-flex items-center gap-1 rounded-full border border-red-400/40 px-2 py-0.5 text-[11px] font-medium text-red-500"
                  >
                    <Trash2 className="h-3 w-3" />
                    {t.chat.wipeBtn}
                  </button>
                </div>
              )}
            </div>

            {/* Saved Chats List */}
            <div className="flex min-h-0 flex-1 flex-col border-t border-[var(--border-main)] pt-3">
              <div className="mb-1.5 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                <span>{ex.chatsHeading}</span>
                {vaultEnabled && <Lock className="h-3 w-3 text-[var(--accent-green)]" />}
              </div>
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
                {savedChats.length === 0 ? (
                  <div className="px-2 py-2 text-[12px] text-[var(--text-muted)]">
                    {ex.noSavedChats}
                  </div>
                ) : (
                  savedChats.map((thread) => {
                    const isCurrent =
                      !isPrivateChat && activeTab === "workspace" && thread.id === activeChatId;
                    return (
                      <div
                        key={thread.id}
                        onClick={() => {
                          handleOpenSavedChat(thread);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] transition ${
                          isCurrent
                            ? "bg-[var(--bg-pill-active)] font-semibold text-[var(--text-primary)]"
                            : "text-[var(--text-secondary)] active:bg-[var(--bg-pill-active)]"
                        }`}
                      >
                        <span className="truncate">{thread.title}</span>
                        <button
                          onClick={(e) => handleDeleteSavedChat(thread.id, e)}
                          aria-label="Delete chat"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] active:text-red-500"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Bottom Controls: Styling, Settings, Theme, Language, Help/Privacy */}
            <div className="shrink-0 space-y-2.5 border-t border-[var(--border-main)] pt-3">
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setOpenModal("skills");
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1.5 text-[12px] font-medium text-[var(--text-primary)]"
                >
                  <Wand2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span className="truncate">
                    {locale === "ru" ? "Скиллы" : locale === "kz" ? "Дағды" : "Skills"}
                  </span>
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setOpenModal("styling");
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1.5 text-[12px] font-medium text-[var(--text-primary)]"
                >
                  <Palette className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                  <span className="truncate">{ex.styling}</span>
                </button>
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setOpenModal("settings");
                  }}
                  className="flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-1.5 text-[12px] font-medium text-[var(--text-primary)]"
                >
                  <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span className="truncate">{ex.settings}</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 px-0.5">
                <div
                  role="group"
                  aria-label="Theme switcher"
                  className="theme-surface relative grid w-[68px] grid-cols-2 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5"
                >
                  <span
                    style={{
                      transform: resolvedTheme === "dark" ? "translateX(100%)" : "translateX(0%)",
                    }}
                    className="pointer-events-none absolute top-0.5 bottom-0.5 left-0.5 w-[calc(50%-2px)] rounded-full bg-[var(--accent-gold-soft)] transition-transform duration-300 ease-out"
                  />
                  <button
                    aria-label={t.sidebar.lightTheme}
                    onClick={() =>
                      updateSettings({
                        theme: "light",
                        customBg: "",
                        customFg: "",
                        stylePreset: "warm-paper",
                      })
                    }
                    className="relative z-10 flex h-7 items-center justify-center text-[var(--text-primary)]"
                  >
                    <Sun className="h-3.5 w-3.5" />
                  </button>
                  <button
                    aria-label={t.sidebar.darkTheme}
                    onClick={() =>
                      updateSettings({
                        theme: "dark",
                        customBg: "",
                        customFg: "",
                        stylePreset: "obsidian-gold",
                      })
                    }
                    className="relative z-10 flex h-7 items-center justify-center text-[var(--text-primary)]"
                  >
                    <Moon className="h-3.5 w-3.5" />
                  </button>
                </div>
                <span className="font-mono text-[11px] text-[var(--text-muted)]">v1.0</span>
              </div>

              <div className="flex items-center justify-between px-1 text-[12px] text-[var(--text-secondary)]">
                <div className="flex items-center gap-3.5">
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setOpenModal("help");
                    }}
                    className="py-1"
                  >
                    {t.sidebar.help}
                  </button>
                  <button
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setOpenModal("privacy");
                    }}
                    className="py-1"
                  >
                    {t.sidebar.privacyPolicy}
                  </button>
                </div>
                <span className="font-mono text-[10.5px] text-[var(--text-muted)]">
                  1 ZEC ≈ ${status?.quote.zecUsd.toFixed(0) ?? "—"}
                </span>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CENTER WORKSPACE COLUMN (Scrolls independently while sidebars stay fixed) */}
      {/* ===================================================================== */}
      <div className="relative z-10 flex h-full min-w-0 flex-1 flex-col overflow-hidden">
        {/* Clean Minimal Top Header with Collapsible Panel Toggles */}
        <header className="theme-surface z-20 flex h-13 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-main)] bg-[var(--bg-app)]/88 px-3 pt-[env(safe-area-inset-top)] backdrop-blur-md sm:h-14 sm:px-6 md:pt-0">
          {/* Left: Mobile Menu Button OR Desktop Sidebar Toggle + Per-Chat Privacy Mode Toggle */}
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-primary)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                title={ex.toggleSidebar}
                aria-label={ex.toggleSidebar}
                className="hidden h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition hover:text-[var(--text-primary)] md:flex"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}

            <button
              onClick={() => setActiveTab("workspace")}
              className="flex min-w-0 items-center gap-1.5 md:hidden"
            >
              <ZPayLogo size={24} />
              <span className="truncate text-[14.5px] font-bold tracking-tight">ZPayAI</span>
            </button>

            {/* Clean Single "Private" Button (All normal chats auto-save locally; Private auto-deletes on close!) */}
            {activeTab === "workspace" && (
              <div className="hidden min-w-0 items-center gap-1.5 md:flex">
                <button
                  onClick={() => handleToggleCurrentChatPrivacy(!isPrivateChat)}
                  title={
                    isPrivateChat
                      ? locale === "ru"
                        ? "Приватный режим включён: чат и файлы только в RAM, удалятся при закрытии"
                        : "Private mode ON: chat & media stay in RAM and auto-delete on close"
                      : locale === "ru"
                        ? "Включить приватный режим (автоудаление при закрытии)"
                        : "Switch to Private ephemeral mode (auto-deletes on close)"
                  }
                  className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-[11.5px] font-semibold transition ${
                    isPrivateChat
                      ? "border-[var(--text-primary)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] shadow-xs"
                      : "border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <EyeOff className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {locale === "ru" ? "Приватный" : locale === "kz" ? "Құпия" : "Private"}
                  </span>
                  {isPrivateChat && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent-gold)]" />
                  )}
                </button>

                {sessionUnlocked && (
                  <>
                    <span
                      className={`items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--accent-green-border)] bg-[var(--accent-green-bg)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-green)] ${
                        browserOpen ? "hidden" : "hidden xl:inline-flex"
                      }`}
                    >
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-green)]" />
                      {activeSpendSession
                        ? `${formatUsd(activeSpendSession.cap_cents ?? settings.spendSessionCapCents)} ${ex.capSuffix}`
                        : t.chat.sessionActive}
                    </span>
                    <button
                      onClick={() => void handlePanicWipe()}
                      title={t.chat.wipeBtn}
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] transition hover:border-red-400/50 hover:text-red-500 ${
                        browserOpen ? "" : "2xl:w-auto 2xl:gap-1 2xl:px-2.5"
                      }`}
                    >
                      <Trash2 className="h-3 w-3" />
                      {!browserOpen && <span className="hidden 2xl:inline">{t.chat.wipeBtn}</span>}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right: Quick New Chat (mobile) + Lock + Live Balance + Refresh + Side Browser Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {activeTab === "workspace" && messages.length > 0 && (
              <button
                onClick={() => handleStartNewChat()}
                aria-label={t.sidebar.newChat}
                title={t.sidebar.newChat}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--accent-gold)] md:hidden"
              >
                <Plus className="h-4 w-4" />
              </button>
            )}

            {vaultEnabled && (
              <button
                onClick={() => setVaultLocked(true)}
                title={ex.lockApp}
                className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2 text-[11.5px] font-medium text-[var(--text-primary)] hover:border-[var(--text-primary)] sm:px-2.5"
              >
                <Lock className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                <span className="hidden sm:inline">{ex.lockApp}</span>
              </button>
            )}

            <button
              onClick={() => setActiveTab("treasury")}
              className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 text-[11.5px] font-medium tabular transition hover:border-[var(--border-strong)] sm:px-3 sm:text-[12px]"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  overpayConnected ? "bg-[var(--accent-gold)]" : "bg-[var(--border-strong)]"
                }`}
              />
              <span>
                {overpayConnected ? formatUsd(coreBalanceCents) : t.topbar.sandboxMode}
              </span>
            </button>

            <button
              onClick={() => void loadStatus()}
              disabled={loadingStatus}
              title={t.topbar.refresh}
              className="hidden h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] xl:flex"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? "animate-spin" : ""}`} />
            </button>

            {/* Toggle Multi-Tab Right Workspace Button (Browser + Studio + Plugins) */}
            <button
              onClick={() => setBrowserOpen((v) => !v)}
              title={ex.toggleBrowser}
              aria-label={ex.toggleBrowser}
              className={`hidden h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition md:inline-flex ${
                browserOpen
                  ? "border-[var(--text-primary)] bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                  : "border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <PanelRight className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {locale === "en" ? "Tools" : locale === "ru" ? "Панель" : "Құралдар"}
              </span>
            </button>
          </div>
        </header>

        {/* Always-Visible Pinned Error Banner (never hidden above chat scroll!) */}
        {errorBanner && (
          <div className="shrink-0 border-b border-red-400/30 bg-red-500/10 px-4 py-2.5 backdrop-blur-md">
            <div className="mx-auto flex w-full max-w-[780px] items-start gap-3 text-[13px] text-red-600 dark:text-red-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="flex-1">{errorBanner}</div>
              <button
                onClick={() => setErrorBanner(null)}
                aria-label="Dismiss error"
                className="rounded-full px-1.5 text-sm font-bold hover:bg-red-500/15"
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Main Content Switch (Internal scroll container so sidebars stay 100% static!) */}
        <main key={locale} className="animate-lang-swap flex min-h-0 flex-1 flex-col overflow-y-auto">

          {/* ================================================================= */}
          {/* TAB 1: MULTI-TURN PRIVATE / SAVED AI CHAT                         */}
          {/* ================================================================= */}
          {activeTab === "workspace" && (
            <div className="animate-tab-enter mx-auto flex w-full max-w-[780px] flex-1 flex-col px-3 py-4 sm:px-6 sm:py-6">
              {messages.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center py-4 text-center sm:min-h-[50vh]">
                  <div className="mb-3.5 h-12 w-12 overflow-hidden rounded-[16px] border border-[var(--border-main)] bg-white shadow-xs sm:mb-5 sm:h-16 sm:w-16 sm:rounded-[20px]">
                    <img
                      src="/brand/zpay-emblem.png"
                      alt="ZPayAI"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <h1 className="text-[23px] font-semibold leading-tight tracking-[-0.03em] sm:text-[36px]">
                    {t.chat.greeting}
                  </h1>
                  <p className="mt-1.5 max-w-md px-2 text-[12.5px] text-[var(--text-secondary)] sm:mt-2 sm:max-w-lg sm:text-[13.5px]">
                    {t.chat.subGreeting}
                  </p>

                  <div className="mt-5 grid w-full grid-cols-1 gap-2 text-left sm:mt-8 sm:grid-cols-2 sm:gap-2.5">
                    {t.chat.starters.map((st) => (
                      <button
                        key={st.title}
                        onClick={() => {
                          setChatMode(st.mode);
                          setUseAmazonSearch(st.enableAmazon);
                          setChatInput(st.prompt);
                          setTimeout(() => inputRef.current?.focus(), 40);
                        }}
                        className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3 transition hover:border-[var(--border-strong)] active:scale-[0.99] sm:p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold sm:text-[13.5px]">{st.title}</span>
                          {st.enableAmazon && (
                            <span className="shrink-0 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-gold)]">
                              Amazon
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-[var(--text-secondary)] sm:mt-1 sm:text-[12px] sm:leading-relaxed">
                          {st.desc}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-5 pb-4 sm:space-y-6 sm:pb-6">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {msg.role === "user" ? (
                        <div className="min-w-0 max-w-[90%] overflow-hidden break-words rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[14px] leading-relaxed sm:max-w-[85%] sm:rounded-3xl sm:px-4 sm:py-3">
                          {msg.attachmentPreview && (
                            <button
                              type="button"
                              onClick={() =>
                                openImageLightbox(
                                  msg.attachmentPreview!,
                                  msg.attachmentName || "photo.jpg"
                                )
                              }
                              title={locale === "ru" ? "Открыть фото на весь экран" : "View full image"}
                              className="group relative mb-2 block overflow-hidden rounded-xl border border-[var(--border-main)] bg-black/5 text-left transition hover:border-[var(--accent-gold)]"
                            >
                              <img
                                src={msg.attachmentPreview}
                                alt={msg.attachmentName || "Attached media"}
                                loading="lazy"
                                className="max-h-52 w-auto max-w-full object-cover transition duration-200 group-hover:scale-[1.02]"
                              />
                              <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-85 backdrop-blur-xs transition group-hover:scale-105 group-hover:opacity-100">
                                <Maximize2 className="h-3.5 w-3.5" />
                              </span>
                            </button>
                          )}
                          {msg.attachmentName && (
                            <div
                              title={msg.attachmentName}
                              className="mb-1.5 inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                            >
                              <FileCheck2 className="h-3 w-3 shrink-0 text-[var(--accent-green)]" />
                              <span className="min-w-0 truncate">{msg.attachmentName}</span>
                              {msg.attachmentSizeKb && (
                                <span className="shrink-0 font-mono text-[10px] text-[var(--text-muted)]">
                                  · {msg.attachmentSizeKb} KB
                                </span>
                              )}
                            </div>
                          )}
                          <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                        </div>
                        ) : (
                          <div className="w-full min-w-0 max-w-full space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <ZPayLogo size={24} />
                                <span className="shrink-0 text-[13px] font-semibold">ZPayAI</span>
                                {msg.model && (
                                  <span
                                    title={msg.model}
                                    className="min-w-0 truncate font-mono text-[11px] text-[var(--text-muted)]"
                                  >
                                    {msg.model}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5">
                                {typeof msg.elapsedMs === "number" && (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--text-secondary)] tabular">
                                    <Clock className="h-2.5 w-2.5" />
                                    {(msg.elapsedMs / 1000).toFixed(1)}s
                                  </span>
                                )}
                                {typeof msg.chargedCents === "number" && (
                                  <span className="rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--accent-gold)] tabular">
                                    {formatUsd(msg.chargedCents)}
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Agent Step Trace (always for 2-step, or always when Verbose is enabled in Settings!) */}
                            {msg.agentSteps &&
                              (msg.agentSteps.length > 1 ||
                                settings.conversationSteps === "verbose") && (
                                <div className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[11.5px]">
                                  <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                    {t.workspace.agentTraceTitle}
                                  </div>
                                  <div className="flex flex-wrap gap-x-5 gap-y-1">
                                    {msg.agentSteps.map((st) => (
                                      <span key={st.orderId}>
                                        {st.step}. {st.name}{" "}
                                        <strong className="font-mono text-[var(--accent-gold)]">
                                          {formatUsd(st.costCents)}
                                        </strong>
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              )}

                            {/* Optional High-Reasoning Refined Prompt Disclosure */}
                            {msg.refinedPrompt && (
                              <details className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/60 px-3.5 py-2 text-[11.5px] text-[var(--text-secondary)]">
                                <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
                                  {locale === "ru"
                                    ? "Улучшенный промпт (Высокий уровень)"
                                    : locale === "kz"
                                      ? "Жақсартылған промпт (Жоғары деңгей)"
                                      : "Refined technical prompt (High reasoning)"}
                                </summary>
                                <div className="mt-1.5 whitespace-pre-wrap leading-relaxed">
                                  {msg.refinedPrompt}
                                </div>
                              </details>
                            )}

                            {/* Antigravity-Style Structured Execution Plan Card */}
                            {msg.planSteps && msg.planSteps.length > 0 && (
                              <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/75 px-4 py-3 text-[12px]">
                                <div className="mb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                  {locale === "ru"
                                    ? "План выполнения"
                                    : locale === "kz"
                                      ? "Орындау жоспары"
                                      : "Execution Plan"}
                                </div>
                                <ul className="space-y-1">
                                  {msg.planSteps.map((step, sIdx) => (
                                    <li
                                      key={sIdx}
                                      className="flex items-center gap-2 text-[var(--text-primary)]"
                                    >
                                      <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]" />
                                      <span>{step.title}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="theme-surface min-w-0 overflow-x-hidden break-words rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4 sm:p-5">
                              {(() => {
                                if (msg.streaming) {
                                  const live = stripLiveStreamText(msg.content);
                                  return (
                                    <div className="space-y-2">
                                      {live.text ? (
                                        <MarkdownRenderer
                                          content={live.text}
                                          onOpenImage={openImageLightbox}
                                        />
                                      ) : (
                                        <div className="flex items-center gap-2 text-[13px] text-[var(--text-secondary)]">
                                          <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent-gold)]" />
                                          <span>{streamStatus || t.chat.sending}</span>
                                        </div>
                                      )}
                                      {live.writingFile && (
                                        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-soft)]/50 px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)]">
                                          <RefreshCw className="h-3 w-3 animate-spin text-[var(--accent-gold)]" />
                                          <span>
                                            {locale === "ru"
                                              ? "Собираю файл для Studio..."
                                              : "Packaging file for Studio..."}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  );
                                }
                                return (
                                  <MarkdownRenderer
                                    onOpenImage={openImageLightbox}
                                    content={
                                      stripProtocolBlocksFromChat(msg.content) ||
                                      (msg.artifacts && msg.artifacts.length > 0
                                        ? locale === "ru"
                                          ? "Готово! Файлы собраны ниже — их можно скачать или запустить в 1 клик."
                                          : locale === "kz"
                                            ? "Дайын! Файлдар төменде — бір батырмамен жүктеңіз немесе іске қосыңыз."
                                            : "Ready! Your files are packaged below for instant download or live preview."
                                        : msg.images && msg.images.length > 0
                                          ? ""
                                          : locale === "ru"
                                            ? "Модель вернула пустой ответ — попробуйте переключить модель на Auto или Claude Haiku."
                                            : locale === "kz"
                                              ? "Модель бос жауап қайтарды — Auto немесе Claude Haiku таңдап көріңіз."
                                              : "Model returned an empty reply — try switching to Auto or Claude Haiku.")
                                    }
                                  />
                                );
                              })()}

                              {/* Inline ChatGPT-Style Private HD Photo Gallery & AI-Generated Images */}
                              {msg.images && msg.images.length > 0 && (
                                <div
                                  className={`mt-3.5 grid gap-2.5 ${
                                    msg.images.length === 1
                                      ? "grid-cols-1"
                                      : "grid-cols-1 sm:grid-cols-2"
                                  }`}
                                >
                                  {msg.images.map((img, imgIdx) => {
                                    const proxiedSrc = resolveChatImageSrc(img.imageUrl);
                                    const isAiGen = img.source.startsWith("ai-generated");
                                    return (
                                      <div
                                        key={`${img.fullUrl.slice(0, 64)}_${imgIdx}`}
                                        className="group relative min-w-0 overflow-hidden rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] transition hover:border-[var(--accent-gold)]"
                                      >
                                        <button
                                          type="button"
                                          onClick={() => openImageLightbox(proxiedSrc, img.title)}
                                          className="relative block w-full overflow-hidden text-left"
                                        >
                                          <img
                                            src={proxiedSrc}
                                            alt={img.title}
                                            loading="lazy"
                                            referrerPolicy="no-referrer"
                                            onError={(e) => {
                                              const card = e.currentTarget.closest(".group");
                                              if (card instanceof HTMLElement) card.style.display = "none";
                                            }}
                                            className={`w-full object-cover transition duration-300 group-hover:scale-[1.02] ${
                                              msg.images!.length === 1
                                                ? "max-h-[420px]"
                                                : "aspect-[4/3]"
                                            }`}
                                          />
                                          <span className="pointer-events-none absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white opacity-85 backdrop-blur-xs transition group-hover:scale-105 group-hover:opacity-100">
                                            <Maximize2 className="h-3.5 w-3.5" />
                                          </span>
                                          {isAiGen && (
                                            <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-black/65 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                                              AI Generated
                                            </span>
                                          )}
                                        </button>
                                        <div className="flex min-w-0 items-center justify-between gap-2 px-3 py-2 text-[11px] text-[var(--text-secondary)]">
                                          <span
                                            title={img.title}
                                            className="min-w-0 flex-1 truncate font-medium text-[var(--text-primary)]"
                                          >
                                            {img.title}
                                          </span>
                                          <div className="flex shrink-0 items-center gap-1.5">
                                            <a
                                              href={proxiedSrc}
                                              download={`${img.title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 32) || "zpayai-photo"}.${img.imageUrl.startsWith("data:image/svg+xml") ? "svg" : img.imageUrl.startsWith("data:image/png") ? "png" : "jpg"}`}
                                              title={locale === "ru" ? "Скачать фото" : "Download image"}
                                              className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                                            >
                                              <Download className="h-3 w-3" />
                                            </a>
                                            {!isAiGen && (
                                              <a
                                                href={img.fullUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                                title={locale === "ru" ? "Открыть источник" : "Open source"}
                                                className="rounded-full p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
                                              >
                                                <ExternalLink className="h-3 w-3" />
                                              </a>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            {/* Instant Per-File Download & Folder Studio Cards right inside Chat */}
                            {msg.artifacts && msg.artifacts.length > 0 && (
                              <div className="theme-surface min-w-0 max-w-full space-y-2 overflow-hidden rounded-2xl border border-[var(--accent-gold)]/55 bg-[var(--accent-gold-soft)]/35 p-3 sm:p-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                                    <FolderOpen className="h-4 w-4 shrink-0 text-[var(--accent-gold)]" />
                                    <span className="truncate">
                                      {locale === "ru"
                                        ? `Готовые файлы (${msg.artifacts.length})`
                                        : locale === "kz"
                                          ? `Дайын файлдар (${msg.artifacts.length})`
                                          : `Ready files (${msg.artifacts.length})`}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5">
                                    <button
                                      onClick={() => {
                                        setStudioFiles((prev) => {
                                          const map = new Map(prev.map((f) => [f.path, f]));
                                          for (const f of msg.artifacts || []) map.set(f.path, f);
                                          return Array.from(map.values());
                                        });
                                        setSelectedStudioPath(msg.artifacts![0].path);
                                        openRightToolTab("studio");
                                      }}
                                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                                    >
                                      <FolderOpen className="h-3 w-3" />
                                      Studio
                                    </button>
                                    {msg.artifacts.length > 1 && (
                                      <button
                                        onClick={() => void downloadArtifactsAsZip(msg.artifacts || [])}
                                        className="inline-flex items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)]"
                                      >
                                        <Package className="h-3 w-3" />
                                        .zip
                                      </button>
                                    )}
                                  </div>
                                </div>

                                <div className="grid min-w-0 grid-cols-1 gap-2 sm:grid-cols-2">
                                  {msg.artifacts.map((art) => (
                                    <div
                                      key={art.path}
                                      className="flex min-w-0 max-w-full items-center justify-between gap-2 overflow-hidden rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-2 sm:px-3"
                                    >
                                      <div className="min-w-0 flex-1 overflow-hidden">
                                        <div
                                          title={art.path}
                                          className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-[var(--text-primary)]"
                                        >
                                          <span className="min-w-0 flex-1 truncate">
                                            {art.path.split("/").pop()}
                                          </span>
                                          {art.truncated && (
                                            <span className="shrink-0 rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-600">
                                              cut
                                            </span>
                                          )}
                                        </div>
                                        <div
                                          title={art.path}
                                          className="truncate font-mono text-[10px] text-[var(--text-muted)]"
                                        >
                                          {art.path}
                                        </div>
                                      </div>
                                      <div className="flex shrink-0 items-center gap-1">
                                        <button
                                          onClick={() => setFullscreenArtifact(art)}
                                          title={
                                            locale === "ru"
                                              ? "Открыть на весь экран"
                                              : locale === "kz"
                                                ? "Толық экранда ашу"
                                                : "Open fullscreen"
                                          }
                                          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                                        >
                                          <Maximize2 className="h-3 w-3 text-[var(--accent-gold)]" />
                                          <span className="hidden sm:inline">
                                            {locale === "ru"
                                              ? "Весь экран"
                                              : locale === "kz"
                                                ? "Толық"
                                                : "Full"}
                                          </span>
                                        </button>
                                        {(art.language === "html" || art.language === "svg") && (
                                          <button
                                            onClick={() => {
                                              setStudioFiles((prev) => {
                                                const map = new Map(prev.map((f) => [f.path, f]));
                                                map.set(art.path, art);
                                                return Array.from(map.values());
                                              });
                                              setSelectedStudioPath(art.path);
                                              openRightToolTab("studio");
                                            }}
                                            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                                          >
                                            <Play className="h-3 w-3 text-[var(--accent-gold)]" />
                                            {locale === "ru"
                                              ? "Запустить"
                                              : locale === "kz"
                                                ? "Іске қосу"
                                                : "Run"}
                                          </button>
                                        )}
                                        {art.truncated && (
                                          <button
                                            onClick={() =>
                                              void handleSendMessage(
                                                locale === "ru"
                                                  ? `Файл ${art.path} оборвался — перепиши его целиком компактно (до 200 строк), чтобы он 100% запускался без ошибок.`
                                                  : `File ${art.path} was truncated — rewrite it cleanly and completely (under 200 lines) so it runs cleanly.`
                                              )
                                            }
                                            className="inline-flex items-center gap-1 rounded-full border border-amber-500/50 bg-amber-500/10 px-2 py-1 text-[10.5px] font-semibold text-amber-600"
                                          >
                                            {locale === "ru" ? "Дописать" : "Finish"}
                                          </button>
                                        )}
                                        <button
                                          onClick={() => downloadSingleArtifact(art)}
                                          title={locale === "ru" ? "Скачать" : "Save"}
                                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-2 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)] sm:px-2.5"
                                        >
                                          <Download className="h-3 w-3" />
                                          <span className="hidden sm:inline">
                                            {locale === "ru"
                                              ? "Скачать"
                                              : locale === "kz"
                                                ? "Жүктеу"
                                                : "Save"}
                                          </span>
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                            {/* Private Web Search Sources (click opens directly in Right Browser) */}
                            {msg.webSources && msg.webSources.length > 0 && (
                              <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
                                {msg.webSources.map((src, sIdx) => (
                                  <button
                                    key={`${src.url}_${sIdx}`}
                                    onClick={() => openUrlInSideBrowser(src.url)}
                                    title={src.title}
                                    className="inline-flex max-w-[195px] min-w-0 items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--text-primary)] sm:max-w-[230px]"
                                  >
                                    <Globe className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
                                    <span className="truncate">{src.title}</span>
                                  </button>
                                ))}
                              </div>
                            )}

                            {/* Product Cards with Side Browser Preview + External ZEC Buy */}
                            {msg.products && msg.products.length > 0 && (
                              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                {msg.products.map((prod) => (
                                  <div
                                    key={prod.asin}
                                    className="theme-surface flex items-start gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3"
                                  >
                                    {prod.imageUrl ? (
                                      <img
                                        src={prod.imageUrl}
                                        alt={prod.title}
                                        className="h-14 w-14 shrink-0 rounded-xl border border-[var(--border-main)] bg-white object-contain p-1"
                                      />
                                    ) : (
                                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--accent-gold)]">
                                        <ShoppingBag className="h-5 w-5" />
                                      </div>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="line-clamp-2 text-[12.5px] font-semibold leading-snug">
                                        {prod.title}
                                      </div>
                                      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
                                        <span className="font-mono text-[11px] text-[var(--text-secondary)]">
                                          {prod.price || prod.asin}
                                        </span>
                                        <div className="flex items-center gap-1">
                                          <button
                                            onClick={() => openUrlInSideBrowser(prod.overpayBuyUrl)}
                                            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-2 py-1 text-[10.5px] font-medium hover:border-[var(--text-primary)]"
                                          >
                                            <Globe className="h-3 w-3" />
                                            {ex.openInBrowser}
                                          </button>
                                          <a
                                            href={prod.overpayBuyUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="inline-flex items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--btn-primary-fg)]"
                                          >
                                            <span>ZEC</span>
                                            <ExternalLink className="h-2.5 w-2.5" />
                                          </a>
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                              <button
                                onClick={() => void copyText(msg.id, msg.content)}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                {copiedKey === msg.id ? (
                                  <>
                                    <Check className="h-3 w-3 text-[var(--accent-green)]" />
                                    {t.workspace.copied}
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    {t.workspace.copyAnswer}
                                  </>
                                )}
                              </button>
                              <button
                                onClick={() =>
                                  void handleSendMessage(
                                    locale === "ru"
                                      ? "Продолжи строго с того места, где остановился, и доведи ответ / файл до полного завершения."
                                      : locale === "kz"
                                        ? "Тоқтаған жерден дәл жалғастырып, жауапты / файлды соңына дейін аяқта."
                                        : "Continue seamlessly from the exact place you stopped and complete the remaining part."
                                  )
                                }
                                disabled={sendingChat}
                                className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:border-[var(--accent-gold)] hover:text-[var(--text-primary)] disabled:opacity-40"
                              >
                                <Play className="h-3 w-3 text-[var(--accent-gold)]" />
                                {locale === "ru"
                                  ? "Продолжить"
                                  : locale === "kz"
                                    ? "Жалғастыру"
                                    : "Continue"}
                              </button>
                              {msg.receipt && (
                                <>
                                  <button
                                    onClick={() => handleDownloadReceipt(msg.receipt)}
                                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                                  >
                                    <Download className="h-3 w-3" />
                                    {t.workspace.downloadReceipt}
                                  </button>
                                  <button
                                    onClick={() => handleVerifyFromMessage(msg)}
                                    className="inline-flex items-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 font-medium text-[var(--accent-gold)] hover:border-[var(--text-primary)]"
                                  >
                                    <ShieldCheck className="h-3 w-3" />
                                    {t.workspace.verifyThisReceipt}
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {sendingChat && (
                      <div className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-3.5 py-2 text-[12.5px] text-[var(--text-secondary)] shadow-2xs">
                        <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent-gold)]" />
                        <span>{t.chat.sending}</span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--text-primary)] tabular">
                          <Clock className="h-3 w-3 text-[var(--accent-gold)]" />
                          {thinkingSeconds.toFixed(1)}s
                        </span>
                      </div>
                    )}
                      <div ref={chatEndRef} />
                    </div>
                  )}
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 2: BALANCE + RECENT OPERATIONS (Unified Zillions Wallet View) */}
          {/* ================================================================= */}
          {activeTab === "treasury" && (
            <div className="animate-tab-enter mx-auto w-full max-w-[920px] px-3.5 py-5 sm:px-8 sm:py-8">
              <div className="mb-5 border-b border-[var(--border-main)] pb-4 sm:mb-6 sm:pb-5">
                <h1 className="text-[22px] font-semibold tracking-tight sm:text-[28px]">{t.treasury.heading}</h1>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)] sm:mt-1.5 sm:text-[13.5px]">
                  {t.treasury.subtitle}
                </p>
              </div>

              <div className="mb-5 grid grid-cols-2 gap-2.5 sm:mb-6 sm:gap-3.5 lg:grid-cols-4">
                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 sm:p-4">
                  <div className="text-[11.5px] text-[var(--text-secondary)] sm:text-[12px]">
                    {t.treasury.creditsCard}
                  </div>
                  <div className="mt-1 font-mono text-[20px] font-semibold tabular sm:mt-1.5 sm:text-[24px]">
                    {overpayConnected ? formatUsd(coreBalanceCents) : "—"}
                  </div>
                  {estRunwayCalls !== null && (
                    <div className="mt-1 text-[11px] text-[var(--text-muted)] sm:text-[11.5px]">
                      ~{estRunwayCalls.toLocaleString()} {t.treasury.runwaySuffix}
                    </div>
                  )}
                </div>

                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 sm:p-4">
                  <div className="text-[11.5px] text-[var(--text-secondary)] sm:text-[12px]">
                    {t.treasury.revenueCard}
                  </div>
                  <div className="mt-1 font-mono text-[20px] font-semibold tabular sm:mt-1.5 sm:text-[24px]">
                    {formatUsd(status?.economics.grossRevenueCents ?? 0)}
                  </div>
                </div>

                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 sm:p-4">
                  <div className="text-[11.5px] text-[var(--text-secondary)] sm:text-[12px]">
                    {t.treasury.spendCard}
                  </div>
                  <div className="mt-1 font-mono text-[20px] font-semibold text-[var(--accent-gold)] tabular sm:mt-1.5 sm:text-[24px]">
                    {formatUsd(status?.economics.totalInferenceCostCents ?? 0)}
                  </div>
                </div>

                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5 sm:p-4">
                  <div className="text-[11.5px] text-[var(--text-secondary)] sm:text-[12px]">
                    {t.treasury.surplusCard}
                  </div>
                  <div className="mt-1 font-mono text-[20px] font-semibold text-[var(--accent-green)] tabular sm:mt-1.5 sm:text-[24px]">
                    +{formatUsd(status?.economics.netSurplusCents ?? 0)}
                  </div>
                </div>
              </div>

              <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 lg:col-span-7">
                  <h2 className="text-[15px] font-semibold">{t.treasury.allowanceTitle}</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {t.treasury.allowanceDesc}
                  </p>

                  {status?.overpay.allowanceAddress ? (
                    <div className="mt-4 flex flex-col items-center gap-4 rounded-xl bg-[var(--bg-subtle)] p-4 sm:flex-row">
                      <div className="rounded-xl border border-[var(--border-main)] bg-white p-2">
                        <img
                          src={status.overpay.allowanceAddress.qrDataUrl}
                          alt="Allowance QR"
                          className="h-28 w-28"
                        />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2 text-[12px]">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">u1...</span>
                          <button
                            onClick={() =>
                              void copyText("allowance", status.overpay.allowanceAddress!.address)
                            }
                            className="inline-flex items-center gap-1 font-semibold text-[var(--accent-gold)]"
                          >
                            {copiedKey === "allowance" ? (
                              <>
                                <Check className="h-3.5 w-3.5" /> {t.workspace.copied}
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" /> {t.workspace.copyUri}
                              </>
                            )}
                          </button>
                        </div>
                        <div className="break-all rounded-lg border border-[var(--border-main)] bg-[var(--bg-card)] p-2.5 font-mono text-[11px]">
                          {status.overpay.allowanceAddress.address}
                        </div>
                        <div className="text-[var(--text-secondary)]">
                          {t.treasury.confirmationsLabel}:{" "}
                          <strong className="text-[var(--text-primary)]">
                            {status.overpay.allowanceAddress.requiredConfirmations}{" "}
                            {t.treasury.blocksWord}
                          </strong>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 rounded-xl border border-dashed border-[var(--border-strong)] p-4 text-[12.5px] text-[var(--text-secondary)]">
                      {t.treasury.noKeyNotice}
                    </div>
                  )}
                </div>

                {/* Simplified 1-click Spend Session Status Card */}
                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 lg:col-span-5">
                  <h2 className="text-[15px] font-semibold">{t.treasury.sessionTitle}</h2>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    {t.treasury.sessionDesc}
                  </p>

                  {activeSpendSession ? (
                    <div className="mt-4 space-y-3 rounded-xl border border-[var(--accent-green-border)] bg-[var(--accent-green-bg)] p-4 text-[12.5px]">
                      <div className="flex items-center justify-between font-semibold text-[var(--accent-green)]">
                        <span>{t.treasury.activeSession}</span>
                        <span className="font-mono">
                          {formatUsd(activeSpendSession.cap_cents ?? settings.spendSessionCapCents)}
                        </span>
                      </div>
                      <div className="break-all font-mono text-[11px] text-[var(--text-secondary)]">
                        {activeSpendSession.id}
                      </div>
                      <button
                        onClick={() => void handleSpendSessionAction("close")}
                        disabled={sessionBusy}
                        className="w-full rounded-full border border-red-400/50 py-2 text-[12.5px] font-semibold text-red-500 transition hover:bg-red-500/10"
                      >
                        {t.treasury.closeSession}
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => void handleSpendSessionAction("open")}
                      disabled={!overpayConnected || sessionBusy}
                      className="mt-5 min-h-[42px] w-full rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)] disabled:opacity-45"
                    >
                      {sessionBusy
                        ? t.treasury.openingSession
                        : `${t.treasury.openSession} · ${formatUsd(settings.spendSessionCapCents)}`}
                    </button>
                  )}
                </div>
              </div>

              {/* Merged Recent Operations Table (Zillions Wallet layout!) */}
              <div className="border-t border-[var(--border-main)] pt-6">
                <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-[16px] font-semibold">{t.history.heading}</h2>
                  <span className="text-[12px] text-[var(--text-muted)]">
                    {t.history.subtitle}
                  </span>
                </div>

                {(status?.economics.recentOrders || []).length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] py-12 text-center">
                    <div className="text-[14px] font-medium text-[var(--text-secondary)]">
                      {t.history.emptyTitle}
                    </div>
                    <p className="mt-1 text-[12.5px] text-[var(--text-muted)]">
                      {t.history.emptyDesc}
                    </p>
                  </div>
                ) : (
                  <div className="theme-surface overflow-x-auto rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
                    <table className="w-full min-w-[500px] text-left text-[13px] tabular">
                      <thead className="border-b border-[var(--border-main)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                        <tr>
                          <th className="py-2 pr-4">{t.history.colInvoice}</th>
                          <th className="py-2 pr-4">{t.history.colService}</th>
                          <th className="py-2 pr-4">{t.history.colMode}</th>
                          <th className="py-2 pr-4 text-right">{t.history.colPrice}</th>
                          <th className="py-2 pr-4 text-right">{t.history.colCost}</th>
                          <th className="py-2 text-right">{t.history.colSurplus}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-main)]">
                        {status?.economics.recentOrders.map((row) => (
                          <tr key={row.invoiceId}>
                            <td className="py-2.5 pr-4 font-mono text-[12px] text-[var(--text-secondary)]">
                              {row.invoiceId}
                            </td>
                            <td className="py-2.5 pr-4 font-medium">{row.serviceTitle}</td>
                            <td className="py-2.5 pr-4 text-[var(--text-secondary)]">
                              {row.paymentMode === "overpay_zec_load"
                                ? "Mainnet ZEC"
                                : "Testnet TAZ"}
                            </td>
                            <td className="py-2.5 pr-4 text-right font-mono">
                              {formatUsd(row.priceUsdCents)}
                            </td>
                            <td className="py-2.5 pr-4 text-right font-mono text-[var(--accent-gold)]">
                              {formatUsd(row.overpayCostCents)}
                            </td>
                            <td className="py-2.5 text-right font-mono font-semibold text-[var(--accent-green)]">
                              +{formatUsd(row.netSurplusCents)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* TAB 3: PAY & QR (ZIP-321 + SHA-256 Receipt Verifier)              */}
          {/* ================================================================= */}
          {activeTab === "payQr" && (
            <div className="animate-tab-enter mx-auto w-full max-w-[920px] px-3.5 py-5 sm:px-8 sm:py-8">
              <div className="mb-5 border-b border-[var(--border-main)] pb-4 sm:mb-6 sm:pb-5">
                <h1 className="text-[22px] font-semibold tracking-tight sm:text-[28px]">{t.payQr.heading}</h1>
                <p className="mt-1 text-[12.5px] text-[var(--text-secondary)] sm:mt-1.5 sm:text-[13.5px]">
                  {t.payQr.subtitle}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 lg:col-span-7">
                  <div className="mb-4 inline-flex flex-wrap rounded-full bg-[var(--bg-subtle)] p-1 text-[12px]">
                    {(
                      [
                        { id: "parse", label: t.payQr.parseTab },
                        { id: "build", label: t.payQr.buildTab },
                        { id: "receipt", label: t.payQr.receiptTab },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        onClick={() => setZipMode(sub.id)}
                        className={`rounded-full px-3.5 py-1.5 font-medium transition ${
                          zipMode === sub.id
                            ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {sub.label}
                      </button>
                    ))}
                  </div>

                  {zipMode === "parse" ? (
                    <div className="space-y-2">
                      <label className="block text-[12px] font-medium text-[var(--text-secondary)]">
                        {t.payQr.uriLabel}
                      </label>
                      <textarea
                        rows={5}
                        value={zipInputUri}
                        onChange={(e) => setZipInputUri(e.target.value)}
                        placeholder="zcash:utest1...?amount=0.01&memo=..."
                        className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3.5 font-mono text-[12px] outline-none focus:border-[var(--text-primary)]"
                      />
                    </div>
                  ) : zipMode === "build" ? (
                    <div className="space-y-3 text-[12.5px]">
                      <div>
                        <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                          {t.payQr.addressLabel}
                        </label>
                        <input
                          type="text"
                          value={zipAddr}
                          onChange={(e) => setZipAddr(e.target.value)}
                          placeholder="utest1..."
                          className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-[12px] outline-none focus:border-[var(--text-primary)]"
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                            {t.payQr.amountLabel}
                          </label>
                          <input
                            type="text"
                            value={zipAmount}
                            onChange={(e) => setZipAmount(e.target.value)}
                            className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3.5 py-2.5 font-mono text-[12px] outline-none focus:border-[var(--text-primary)]"
                          />
                        </div>
                        <div>
                          <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                            {t.payQr.labelField}
                          </label>
                          <input
                            type="text"
                            value={zipLabel}
                            onChange={(e) => setZipLabel(e.target.value)}
                            className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-[12px] outline-none focus:border-[var(--text-primary)]"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                          {t.payQr.memoLabel}
                        </label>
                        <textarea
                          rows={3}
                          value={zipMemo}
                          onChange={(e) => setZipMemo(e.target.value)}
                          className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3 font-mono text-[12px] outline-none focus:border-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 text-[12.5px]">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="font-medium text-[var(--text-secondary)]">
                            {t.payQr.receiptJsonLabel}
                          </label>
                          <input
                            ref={receiptFileInputRef}
                            type="file"
                            accept=".json,application/json"
                            onChange={handleReceiptFileUpload}
                            className="hidden"
                          />
                          <button
                            type="button"
                            onClick={() => receiptFileInputRef.current?.click()}
                            className="rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium hover:border-[var(--text-primary)]"
                          >
                            {t.payQr.receiptUploadBtn}
                          </button>
                        </div>
                        <textarea
                          rows={4}
                          value={receiptJsonInput}
                          onChange={(e) => setReceiptJsonInput(e.target.value)}
                          placeholder='{"schema":"zpayai.receipt.v1","outputCommitmentSha256":"..."}'
                          className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3 font-mono text-[11.5px] outline-none focus:border-[var(--text-primary)]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-medium text-[var(--text-secondary)]">
                          {t.payQr.receiptAnswerLabel}
                        </label>
                        <textarea
                          rows={4}
                          value={receiptAnswerInput}
                          onChange={(e) => setReceiptAnswerInput(e.target.value)}
                          className="theme-surface w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3 text-[12px] outline-none focus:border-[var(--text-primary)]"
                        />
                      </div>
                    </div>
                  )}

                  {zipMode === "receipt" ? (
                    <>
                      <button
                        onClick={() => void handleVerifyReceipt()}
                        className="mt-4 min-h-[44px] w-full rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13.5px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)]"
                      >
                        {t.payQr.receiptVerifyBtn}
                      </button>
                      {receiptVerifyError && (
                        <div className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-[12px] text-red-500">
                          {receiptVerifyError}
                        </div>
                      )}
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => void handleInspectZip321()}
                        className="mt-4 min-h-[44px] w-full rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13.5px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)]"
                      >
                        {zipMode === "parse" ? t.payQr.parseBtn : t.payQr.buildBtn}
                      </button>
                      {zipInspectError && (
                        <div className="mt-3 rounded-xl border border-red-400/40 bg-red-500/10 p-3 text-[12px] text-red-500">
                          {zipInspectError}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="theme-surface rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 lg:col-span-5">
                  <h2 className="mb-3 text-[14px] font-semibold">{t.payQr.resultTitle}</h2>
                  {zipMode === "receipt" ? (
                    receiptVerifyResult ? (
                      <div className="space-y-3 text-[12.5px]">
                        <div
                          className={`rounded-2xl border p-4 ${
                            receiptVerifyResult.valid
                              ? "border-[var(--accent-green-border)] bg-[var(--accent-green-bg)]"
                              : "border-red-400/40 bg-red-500/10"
                          }`}
                        >
                          <div
                            className={`font-semibold ${
                              receiptVerifyResult.valid
                                ? "text-[var(--accent-green)]"
                                : "text-red-500"
                            }`}
                          >
                            {receiptVerifyResult.valid
                              ? t.payQr.receiptValidTitle
                              : t.payQr.receiptInvalidTitle}
                          </div>
                          <p className="mt-1 text-[12px] text-[var(--text-secondary)]">
                            {receiptVerifyResult.valid
                              ? t.payQr.receiptValidDesc
                              : t.payQr.receiptInvalidDesc}
                          </p>
                        </div>
                        <div className="space-y-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
                          <div>
                            <div className="text-[var(--text-muted)]">
                              {t.payQr.receiptExpectedHash}
                            </div>
                            <div className="break-all">{receiptVerifyResult.expectedHash}</div>
                          </div>
                          <div>
                            <div className="text-[var(--text-muted)]">
                              {t.payQr.receiptActualHash}
                            </div>
                            <div className="break-all">{receiptVerifyResult.actualHash}</div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                        {t.payQr.receiptValidDesc}
                      </p>
                    )
                  ) : zipInspectResult ? (
                    <div className="space-y-4">
                      {typeof zipInspectResult.qrDataUrl === "string" && (
                        <div className="flex justify-center">
                          <div className="rounded-xl border border-[var(--border-main)] bg-white p-2">
                            <img
                              src={zipInspectResult.qrDataUrl}
                              alt="ZIP-321 QR"
                              className="h-36 w-36"
                            />
                          </div>
                        </div>
                      )}
                      <pre className="max-h-72 overflow-auto rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-3 font-mono text-[11px]">
                        {JSON.stringify(zipInspectResult.parsed || zipInspectResult, null, 2)}
                      </pre>
                    </div>
                  ) : (
                    <p className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
                      {t.payQr.emptyHint}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Pinned Non-Overlapping Chat Composer (Never covers messages or mobile keyboard!) */}
        {activeTab === "workspace" && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFiles(true);
            }}
            onDragLeave={() => setIsDraggingFiles(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFiles(false);
              if (e.dataTransfer.files?.length) {
                void ingestFileList(e.dataTransfer.files);
              }
            }}
            className="shrink-0 bg-gradient-to-t from-[var(--bg-app)] via-[var(--bg-app)]/92 to-transparent px-2.5 pt-1.5 pb-2 sm:px-4 sm:pt-2 sm:pb-4"
          >
            <div className="mx-auto max-w-[780px]">
              <div
                className={`theme-surface rounded-[20px] border bg-[var(--bg-card)]/96 p-2 shadow-[0_6px_24px_-12px_rgba(0,0,0,0.14)] backdrop-blur-md sm:rounded-[24px] sm:p-3 ${
                  isDraggingFiles
                    ? "border-[var(--accent-gold)] ring-2 ring-[var(--accent-gold)]/30"
                    : "border-[var(--border-strong)]"
                }`}
              >
                {/* Persisted Per-Chat Media & File Memory Strip (AI remembers these across follow-ups!) */}
                {chatAttachments.length > 0 && !attachedFile && (
                  <div className="no-scrollbar mb-1.5 flex items-center gap-1.5 overflow-x-auto px-1 text-[11px]">
                    <span className="shrink-0 font-medium text-[var(--text-muted)]">
                      {locale === "ru"
                        ? "В памяти чата:"
                        : locale === "kz"
                          ? "Чат жадында:"
                          : "In chat memory:"}
                    </span>
                    {chatAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] py-0.5 pr-1.5 pl-1.5 text-[11px] transition hover:border-[var(--accent-gold)]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            if (att.previewDataUrl) {
                              openImageLightbox(att.previewDataUrl, att.name);
                            } else {
                              setFullscreenArtifact({
                                path: att.name,
                                content: att.content,
                                language: inferLanguageFromPath(att.name),
                                source: "user",
                              });
                            }
                          }}
                          title={att.name}
                          className="inline-flex items-center gap-1.5 text-left"
                        >
                          {att.previewDataUrl ? (
                            <img
                              src={att.previewDataUrl}
                              alt={att.name}
                              loading="lazy"
                              className="h-4 w-4 rounded-full object-cover"
                            />
                          ) : (
                            <FileCheck2 className="h-3 w-3 text-[var(--accent-green)]" />
                          )}
                          <span className="max-w-[115px] truncate font-medium text-[var(--text-primary)]">
                            {att.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveChatAttachment(att.id)}
                          aria-label={`Remove ${att.name} from chat memory`}
                          className="rounded-full p-0.5 text-[var(--text-muted)] hover:text-red-500"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {preparingMedia && (
                  <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-[var(--accent-gold-soft)]/50 px-3 py-1.5 text-[11.5px] font-medium text-[var(--text-primary)]">
                    <RefreshCw className="h-3.5 w-3.5 animate-spin text-[var(--accent-gold)]" />
                    <span>
                      {locale === "ru"
                        ? "Обработка фото/видео в RAM..."
                        : locale === "kz"
                          ? "Фото/видео RAM-да өңделуде..."
                          : "Preparing photo/video in RAM..."}
                    </span>
                  </div>
                )}

                {attachedFile && (
                  <div className="mb-1.5 flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-subtle)] px-2.5 py-1.5 text-[11.5px] sm:mb-2 sm:px-3">
                    <div className="flex min-w-0 items-center gap-2">
                      {attachedFile.imagePreview ? (
                        <button
                          type="button"
                          onClick={() => openImageLightbox(attachedFile.imagePreview!, attachedFile.name)}
                          title={locale === "ru" ? "Открыть фото" : "View image"}
                          className="shrink-0 overflow-hidden rounded-md border border-[var(--border-main)] transition hover:border-[var(--accent-gold)]"
                        >
                          <img
                            src={attachedFile.imagePreview}
                            alt={attachedFile.name}
                            className="h-8 w-8 object-cover"
                          />
                        </button>
                      ) : (
                        <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]" />
                      )}
                      <span className="truncate font-medium">{attachedFile.name}</span>
                      {attachedFile.mediaBadge ? (
                        <span className="shrink-0 rounded-full border border-[var(--accent-gold)]/45 bg-[var(--accent-gold-soft)]/60 px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
                          {attachedFile.mediaBadge}
                        </span>
                      ) : (
                        <span className="hidden font-mono text-[10.5px] text-[var(--text-muted)] sm:inline">
                          sha256:{attachedFile.sha256Short}…
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => setAttachedFile(null)}
                      aria-label="Remove attachment"
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <textarea
                  ref={inputRef}
                  rows={2}
                  value={chatInput}
                  onChange={(e) => {
                    setChatInput(e.target.value);
                    const el = e.currentTarget;
                    el.style.height = "auto";
                    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (settings.sendShortcut === "ctrl_enter") {
                      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                        e.preventDefault();
                        void handleSendMessage();
                      }
                    } else if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void handleSendMessage();
                    }
                  }}
                  placeholder={t.chat.inputPlaceholder}
                  className="max-h-[140px] min-h-[48px] w-full resize-none bg-transparent px-2 py-1 text-[16px] leading-snug text-[var(--text-primary)] placeholder-[var(--text-muted)] outline-none sm:text-[14px] sm:leading-relaxed"
                />

                <div className="mt-1.5 flex items-center justify-between gap-1.5 border-t border-[var(--border-main)] pt-2 sm:mt-2 sm:gap-2 sm:pt-2.5">
                  <div className="no-scrollbar flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-x-auto sm:flex-wrap sm:gap-1.5 sm:overflow-visible">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept=".pdf,.docx,.txt,.md,.json,.csv,.tsv,.html,.css,.js,.jsx,.ts,.tsx,.py,.sol,.rs,.sql,.log,.png,.jpg,.jpeg,.webp,.mp4,.webm,.mov,.m4v,image/*,video/*"
                      onChange={handleFileAttach}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      title={t.workspace.attachFile}
                      aria-label={t.workspace.attachFile}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] text-[11.5px] font-medium transition hover:border-[var(--text-primary)] sm:w-auto sm:px-2.5"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      <span className="hidden xl:inline">{t.workspace.attachFile}</span>
                    </button>

                    <select
                      aria-label={t.workspace.modelLabel}
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="h-8 max-w-[78px] shrink-0 truncate rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-1.5 py-0 text-[11px] leading-8 font-medium outline-none focus:border-[var(--text-primary)] sm:max-w-[165px] sm:px-2.5 sm:text-[11.5px]"
                    >
                      <optgroup
                        label={
                          locale === "ru"
                            ? "⚡ Рекомендуемые (1–3с)"
                            : locale === "kz"
                              ? "⚡ Ұсынылған (1–3с)"
                              : "⚡ Recommended (Fast · 1–3s)"
                        }
                      >
                        {availableModels
                          .filter((m) => m.id === "auto" || m.id.startsWith("direct:"))
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.id === "auto"
                                ? "Auto · Smart"
                                : `${m.label.replace(/\s*\([^)]*\)/g, "")} · Turbo`}
                            </option>
                          ))}
                      </optgroup>
                      <optgroup
                        label={
                          locale === "ru"
                            ? "🛡 Overpay Pro (ZEC · 1.5–4с)"
                            : locale === "kz"
                              ? "🛡 Overpay Pro (ZEC · 1.5–4с)"
                              : "🛡 Overpay Pro (ZEC · 1.5–4s)"
                        }
                      >
                        {availableModels
                          .filter(
                            (m) =>
                              m.id !== "auto" &&
                              !m.id.startsWith("direct:") &&
                              !m.id.startsWith("or:")
                          )
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {`${m.label.replace(/\s*\([^)]*\)/g, "")} · ${m.provider.replace(/^Overpay\s*·\s*/i, "")}`}
                            </option>
                          ))}
                      </optgroup>
                      <optgroup
                        label={
                          locale === "ru"
                            ? "🌐 Бесплатные (OpenRouter · страховка)"
                            : locale === "kz"
                              ? "🌐 Тегін (OpenRouter · сақтандыру)"
                              : "🌐 Free (OpenRouter + Failover)"
                        }
                      >
                        {availableModels
                          .filter((m) => m.id.startsWith("or:"))
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {`${m.label.replace(/\s*\([^)]*\)/g, "")} · Free`}
                            </option>
                          ))}
                      </optgroup>
                    </select>

                    {/* 3-Level Reasoning & Prompt Optimizer Pill (Low / Medium / High) */}
                    <div
                      role="group"
                      aria-label="Reasoning level"
                      title={
                        locale === "ru"
                          ? "Уровень рассуждения и улучшения промпта"
                          : locale === "kz"
                            ? "Ойлау және промптты жақсарту деңгейі"
                            : "Reasoning & prompt refinement level"
                      }
                      className="inline-flex h-8 shrink-0 items-center rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] p-0.5 text-[10px] font-medium sm:text-[10.5px]"
                    >
                      {(
                        [
                          {
                            id: "low" as ReasoningLevel,
                            label: locale === "ru" ? "Низк" : locale === "kz" ? "Төм" : "Low",
                          },
                          {
                            id: "medium" as ReasoningLevel,
                            label: locale === "ru" ? "Сред" : locale === "kz" ? "Орт" : "Med",
                          },
                          {
                            id: "high" as ReasoningLevel,
                            label: locale === "ru" ? "Выс" : locale === "kz" ? "Жоғ" : "High",
                          },
                        ]
                      ).map((lvl) => (
                        <button
                          key={lvl.id}
                          type="button"
                          onClick={() => {
                            setReasoningLevel(lvl.id);
                            updateSettings({ reasoningLevel: lvl.id });
                          }}
                          className={`rounded-full px-1.5 py-0.5 transition sm:px-2 ${
                            reasoningLevel === lvl.id
                              ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                              : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          {lvl.label}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setOpenModal("skills")}
                      title={locale === "ru" ? "Скиллы ИИ" : locale === "kz" ? "ЖИ дағдылары" : "AI Skills"}
                      aria-label={locale === "ru" ? "Скиллы ИИ" : "AI Skills"}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-full border text-[11.5px] font-medium transition sm:w-auto sm:px-2.5 ${
                        enabledSkillIds.length > 0
                          ? "border-[var(--accent-gold)]/70 bg-[var(--accent-gold-soft)]/55 text-[var(--text-primary)]"
                          : "border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Wand2 className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                      <span className="hidden sm:inline">
                        {locale === "ru" ? "Скиллы" : locale === "kz" ? "Дағды" : "Skills"}
                        {enabledSkillIds.length > 0 ? ` (${enabledSkillIds.length})` : ""}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setUseWebSearch((v) => !v);
                        if (!useWebSearch) setUseAmazonSearch(false);
                      }}
                      title={locale === "en" ? "Web search" : locale === "ru" ? "Веб-поиск" : "Веб-іздеу"}
                      aria-label={locale === "en" ? "Web search" : locale === "ru" ? "Веб-поиск" : "Веб-іздеу"}
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-full border text-[11.5px] font-medium transition sm:w-auto sm:px-2.5 ${
                        useWebSearch
                          ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <Globe className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">{locale === "en" ? "Web" : locale === "ru" ? "Веб" : "Веб"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setUseAmazonSearch((v) => !v);
                        if (!useAmazonSearch) setUseWebSearch(false);
                      }}
                      title="Amazon Shopping (ZEC)"
                      aria-label="Amazon Shopping"
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center gap-1 rounded-full border text-[11.5px] font-medium transition sm:w-auto sm:px-2.5 ${
                        useAmazonSearch
                          ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] text-[var(--text-primary)]"
                          : "border-[var(--border-main)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Amazon</span>
                    </button>
                  </div>

                  {sendingChat ? (
                    <button
                      type="button"
                      onClick={handleStopStreaming}
                      title={locale === "ru" ? "Остановить генерацию" : "Stop generating"}
                      aria-label={locale === "ru" ? "Остановить генерацию" : "Stop generating"}
                      className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-500 text-white shadow-xs transition hover:bg-red-600 active:scale-95"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSendMessage()}
                      disabled={!chatInput.trim() && !attachedFile}
                      aria-label={ex.sendAria}
                      className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)] disabled:opacity-35"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-2 hidden items-center justify-between px-2 text-[11px] text-[var(--text-muted)] sm:flex">
                <span>{isPrivateChat ? ex.privateHint : ex.savedHint}</span>
                <span className="font-mono tabular">
                  1 ZEC ≈ ${status?.quote.zecUsd.toFixed(2) ?? "—"}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* MOBILE BOTTOM NAVIGATION BAR (< 768px) — In-Flow, Zero Overlap! */}
        <nav
          aria-label="Mobile navigation"
          className="theme-surface z-30 shrink-0 border-t border-[var(--border-main)] bg-[var(--bg-card)]/96 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <div className="grid grid-cols-4">
            {navItems.map(({ key, label, icon: Icon }) => {
              const active = !browserOpen && activeTab === key;
              return (
                <button
                  key={key}
                  onClick={() => {
                    setBrowserOpen(false);
                    setActiveTab(key);
                  }}
                  className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10.5px] font-medium transition ${
                    active ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
                  }`}
                >
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      active ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"
                    }`}
                  />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
            <button
              onClick={() => setBrowserOpen((v) => !v)}
              className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[10.5px] font-medium transition ${
                browserOpen ? "text-[var(--text-primary)]" : "text-[var(--text-muted)]"
              }`}
            >
              <PanelRight
                className={`h-[18px] w-[18px] ${
                  browserOpen ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"
                }`}
              />
              <span className="truncate">
                {locale === "en" ? "Tools" : locale === "ru" ? "Панель" : "Құралдар"}
              </span>
              {studioFiles.length > 0 && (
                <span className="absolute top-1.5 right-[22%] flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent-gold)] px-1 font-mono text-[9.5px] font-bold text-[var(--accent-gold-fg)]">
                  {studioFiles.length}
                </span>
              )}
            </button>
          </div>
        </nav>
      </div>

      {/* ===================================================================== */}
      {/* SMOOTHLY ANIMATED MULTI-TAB RIGHT WORKSPACE (Antigravity Style!)      */}
      {/* ===================================================================== */}
      {browserOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          onPointerDown={(e) => {
            e.preventDefault();
            setDraggingPane("browser");
          }}
          onDoubleClick={() => updateSettings({ browserWidth: 500 })}
          className={`resize-handle z-20 hidden lg:block ${
            draggingPane === "browser" ? "dragging" : ""
          }`}
        />
      )}
      <div
        style={{ "--right-pane-w": `${settings.browserWidth}px` } as React.CSSProperties}
        data-open={browserOpen ? "true" : "false"}
        className={`right-pane-shell fixed inset-0 z-40 h-[100dvh] overflow-hidden lg:sticky lg:top-0 lg:z-10 lg:h-[100dvh] lg:shrink-0 ${
          draggingPane === "browser"
            ? ""
            : "transition-[width,opacity,transform,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
        } ${
          browserOpen
            ? "visible pointer-events-auto opacity-100 translate-x-0"
            : "invisible pointer-events-none opacity-0 translate-x-4 lg:translate-x-0"
        }`}
      >
        <RightWorkspacePane
          locale={locale}
          tabs={rightTabs}
          activeTabId={activeRightTabId}
          widthPx={settings.browserWidth}
          searchEngine={settings.searchEngine}
          defaultViewMode={settings.browserDefaultView}
          studioFiles={studioFiles}
          selectedStudioPath={selectedStudioPath}
          useWebSearch={useWebSearch}
          useAmazonSearch={useAmazonSearch}
          useFileGenerator={useFileGenerator}
          activityLog={activityLog}
          onSelectTab={setActiveRightTabId}
          onAddTab={addRightTab}
          onCloseTab={closeRightTab}
          onUpdateTab={updateRightTab}
          onChangeWidth={(w) => updateSettings({ browserWidth: w })}
          onChangeSearchEngine={(eng) => updateSettings({ searchEngine: eng })}
          onSelectStudioPath={setSelectedStudioPath}
          onUpdateStudioFile={(path, nextContent) =>
            setStudioFiles((prev) =>
              prev.map((f) => (f.path === path ? { ...f, content: nextContent } : f))
            )
          }
          onAddStudioFiles={(newFiles) =>
            setStudioFiles((prev) => {
              const map = new Map(prev.map((f) => [f.path, f]));
              for (const f of newFiles) map.set(f.path, f);
              return Array.from(map.values());
            })
          }
          onRemoveStudioFile={(path) =>
            setStudioFiles((prev) => prev.filter((f) => f.path !== path))
          }
          onSendFileToChat={(file) => {
            const imgB64 =
              file.language === "image" && file.content.startsWith("data:image/")
                ? file.content.slice(file.content.indexOf(",") + 1)
                : null;
            setAttachedFile({
              name: file.path,
              content: file.language === "image" ? `[Image: ${file.path}]` : file.content.slice(0, 7000),
              sha256Short: "studio",
              sizeKb: Math.max(1, Math.round(file.content.length / 1024)),
              imagePreview: file.language === "image" ? file.content : undefined,
              mediaBadge: imgB64 ? "Photo · Studio" : undefined,
              mediaParts: imgB64
                ? [{ mimeType: "image/jpeg", dataBase64: imgB64, label: `Studio Image: ${file.path}` }]
                : undefined,
            });
            setActiveTab("workspace");
            setBrowserOpen(false);
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          onFixRuntimeError={(file, errorText) => {
            setAttachedFile({
              name: file.path,
              content: file.content.slice(0, 7000),
              sha256Short: "studio",
              sizeKb: Math.max(1, Math.round(file.content.length / 1024)),
            });
            setActiveTab("workspace");
            void handleSendMessage(
              locale === "ru"
                ? `Исправь ошибку запуска в файле ${file.path}: "${errorText}". Верни полный рабочий исправленный файл через :::file path="${file.path}".`
                : `Fix this runtime error in ${file.path}: "${errorText}". Return the complete fixed file via :::file path="${file.path}".`
            );
          }}
          onExtractBinaryFile={extractBinaryFile}
          onToggleWebSearch={() => {
            setUseWebSearch((v) => !v);
            if (!useWebSearch) setUseAmazonSearch(false);
          }}
          onToggleAmazonSearch={() => {
            setUseAmazonSearch((v) => !v);
            if (!useAmazonSearch) setUseWebSearch(false);
          }}
          onToggleFileGenerator={() => setUseFileGenerator((v) => !v)}
          onAskAiAboutPage={(promptText) => {
            setChatInput(promptText);
            setActiveTab("workspace");
            setTimeout(() => inputRef.current?.focus(), 60);
          }}
          onRunSideQuestion={handleRunSideQuestion}
          onClosePane={() => setBrowserOpen(false)}
        />
      </div>

      {/* ===================================================================== */}
      {/* 1-TIME ZCASH CHAT UNLOCK MODAL                                        */}
      {/* ===================================================================== */}
      {showUnlockModal && sessionInvoice && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowUnlockModal(false)}
          className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in theme-surface max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold tracking-tight">{t.chat.unlockModalTitle}</h2>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                  {t.chat.unlockModalDesc}
                </p>
              </div>
              <button
                onClick={() => setShowUnlockModal(false)}
                aria-label="Close"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-main)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 rounded-full bg-[var(--bg-subtle)] p-1 text-[11.5px]">
              <button
                onClick={() => {
                  setPaymentMode("testnet_sandbox");
                  void createZcashSessionInvoice("testnet_sandbox", useAmazonSearch);
                }}
                className={`rounded-full py-1.5 font-semibold transition ${
                  paymentMode === "testnet_sandbox"
                    ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {t.workspace.railTestnet}
              </button>
              <button
                disabled={!overpayConnected}
                onClick={() => {
                  setPaymentMode("overpay_zec_load");
                  void createZcashSessionInvoice("overpay_zec_load", useAmazonSearch);
                }}
                className={`rounded-full py-1.5 font-semibold transition disabled:opacity-40 ${
                  paymentMode === "overpay_zec_load"
                    ? "bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {t.workspace.railLive}
              </button>
            </div>

            <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl bg-[var(--bg-subtle)] p-4 sm:flex-row">
              <div className="rounded-xl border border-[var(--border-main)] bg-white p-2">
                <img src={sessionInvoice.qrDataUrl} alt="Zcash QR" className="h-28 w-28" />
              </div>
              <div className="min-w-0 flex-1 text-center sm:text-left">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  {t.workspace.amountDue}
                </div>
                <div className="font-mono text-[20px] font-bold tabular">
                  {sessionInvoice.invoice.quotedZec}{" "}
                  <span className="text-[13px] text-[var(--accent-gold)]">
                    {sessionInvoice.invoice.network === "testnet" ? "TAZ" : "ZEC"}
                  </span>
                </div>
                <div className="text-[12px] text-[var(--text-secondary)] tabular">
                  {formatUsd(sessionInvoice.invoice.priceUsdCents)} · ~
                  {sessionInvoice.priceKzt.toLocaleString()} ₸
                </div>
                <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-green)]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  ZIP-321 · {sessionInvoice.memoBytes}/512 B
                </div>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <a
                href={sessionInvoice.invoice.zip321Uri}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] py-2 text-[12px] font-medium hover:border-[var(--text-primary)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                {t.workspace.openWallet}
              </a>
              <button
                onClick={() => void copyText("modal_uri", sessionInvoice.invoice.zip321Uri)}
                className="flex items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] px-3.5 py-2 text-[12px] font-medium hover:border-[var(--text-primary)]"
              >
                {copiedKey === "modal_uri" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[var(--accent-green)]" />
                    {t.workspace.copied}
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    {t.workspace.copyUri}
                  </>
                )}
              </button>
            </div>

            {/* Quiet expandable txid field so regular users aren't confused */}
            {sessionInvoice.invoice.paymentMode === "testnet_sandbox" && (
              <details className="mt-3 text-[11.5px] text-[var(--text-muted)]">
                <summary className="cursor-pointer hover:text-[var(--text-primary)]">
                  {ex.haveTxid}
                </summary>
                <input
                  type="text"
                  value={testnetTxid}
                  onChange={(e) => setTestnetTxid(e.target.value)}
                  placeholder={t.workspace.optionalTxid}
                  className="mt-2 w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-subtle)] px-3 py-2 font-mono text-[11.5px] text-[var(--text-primary)] outline-none focus:border-[var(--text-primary)]"
                />
              </details>
            )}

            <button
              onClick={() => void handleConfirmUnlockAndSend()}
              disabled={confirmingUnlock}
              className="mt-4 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[var(--btn-primary-bg)] py-2.5 text-[13.5px] font-semibold text-[var(--btn-primary-fg)] transition hover:bg-[var(--btn-primary-hover)] disabled:opacity-55"
            >
              {confirmingUnlock ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  {t.workspace.verifying}
                </>
              ) : (
                t.chat.confirmAndSend
              )}
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* AI SKILLS MANAGER MODAL (Built-in + Custom Skills)                    */}
      {/* ===================================================================== */}
      <SkillsModal
        open={openModal === "skills"}
        locale={locale}
        builtinSkills={builtinSkills}
        customSkills={customSkills}
        enabledIds={enabledSkillIds}
        onToggleSkill={handleToggleSkill}
        onAddCustomSkill={handleAddCustomSkill}
        onDeleteCustomSkill={handleDeleteCustomSkill}
        onClose={() => setOpenModal(null)}
      />

      {/* ===================================================================== */}
      {/* FULLSCREEN VIEWER FOR GAMES, HTML APPS, DOCS & CODE                   */}
      {/* ===================================================================== */}
      <FullscreenArtifactModal
        file={fullscreenArtifact}
        locale={locale}
        onUpdateContent={(path, nextContent) => {
          setFullscreenArtifact((prev) =>
            prev && prev.path === path ? { ...prev, content: nextContent } : prev
          );
          setStudioFiles((prev) =>
            prev.map((f) => (f.path === path ? { ...f, content: nextContent } : f))
          );
        }}
        onFixRuntimeError={(file, errorText) => {
          setAttachedFile({
            name: file.path,
            content: file.content.slice(0, 7000),
            sha256Short: "studio",
            sizeKb: Math.max(1, Math.round(file.content.length / 1024)),
          });
          setActiveTab("workspace");
          void handleSendMessage(
            locale === "ru"
              ? `Исправь ошибку запуска в файле ${file.path}: "${errorText}". Верни полный рабочий исправленный файл через :::file path="${file.path}".`
              : `Fix this runtime error in ${file.path}: "${errorText}". Return the complete fixed file via :::file path="${file.path}".`
          );
        }}
        onClose={() => setFullscreenArtifact(null)}
      />

      {/* ===================================================================== */}
      {/* DEDICATED LIVE STYLING STUDIO DRAWER                                  */}
      {/* ===================================================================== */}
      <StylingModal
        open={openModal === "styling"}
        locale={locale}
        settings={settings}
        onUpdateSettings={updateSettings}
        onResetStyling={resetStylingOnly}
        onClose={() => setOpenModal(null)}
      />

      {/* ===================================================================== */}
      {/* FULL ANTIGRAVITY-STYLE SETTINGS MODAL                                 */}
      {/* ===================================================================== */}
      <SettingsModal
        open={openModal === "settings"}
        locale={locale}
        settings={settings}
        models={availableModels.map((m) => ({
          id: m.id,
          label: m.label,
          provider: m.provider,
          approxCostCents: m.estCentsPerCall,
        }))}
        coreBalanceCents={coreBalanceCents ?? 0}
        overpayConnected={overpayConnected}
        vaultEnabled={vaultEnabled}
        savedChatCount={savedChats.length}
        onUpdateSettings={updateSettings}
        onChangeLocale={applyLocale}
        onResetSettings={resetSettings}
        onOpenStyling={() => setOpenModal("styling")}
        onSetVaultPassword={handleSetVaultPassword}
        onDisableVaultPassword={handleDisableVaultPassword}
        onLockNow={() => setVaultLocked(true)}
        onExportChats={handleExportSavedChats}
        onClearAllData={() => {
          handleResetVault();
          setOpenModal(null);
        }}
        onClose={() => setOpenModal(null)}
      />

      {/* ===================================================================== */}
      {/* HELP & SYSTEM SECURITY / PRIVACY POLICY MODALS                        */}
      {/* ===================================================================== */}
      {(openModal === "help" || openModal === "privacy") && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOpenModal(null)}
          className="animate-backdrop fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-modal-in theme-surface max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:max-h-[86vh] sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-bold tracking-tight">
                  {openModal === "help" ? t.helpModal.title : t.privacyModal.title}
                </h2>
                <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
                  {openModal === "help" ? t.helpModal.subtitle : t.privacyModal.subtitle}
                </p>
              </div>
              <button
                onClick={() => setOpenModal(null)}
                aria-label="Close modal"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-main)] text-[var(--text-secondary)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {openModal === "help" ? (
              <div className="mt-5 space-y-3.5">
                {t.helpModal.steps.map((step) => (
                  <div
                    key={step.title}
                    className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-4"
                  >
                    <div className="text-[13.5px] font-semibold">{step.title}</div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                      {step.desc}
                    </p>
                  </div>
                ))}
                <div className="flex items-center justify-between pt-2">
                  <button
                    onClick={() => {
                      setOpenModal(null);
                      setShowWelcome(true);
                    }}
                    className="text-[13px] font-medium text-[var(--accent-gold)] hover:underline"
                  >
                    {t.helpModal.replayWelcome}
                  </button>
                  <button
                    onClick={() => setOpenModal(null)}
                    className="rounded-full bg-[var(--btn-primary-bg)] px-5 py-2 text-[13px] font-semibold text-[var(--btn-primary-fg)]"
                  >
                    {t.helpModal.close}
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3.5 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                <div className="rounded-2xl border border-[var(--accent-green-border)] bg-[var(--accent-green-bg)] p-4">
                  <div className="mb-2 flex items-center gap-1.5 font-semibold text-[var(--accent-green)]">
                    <ShieldCheck className="h-4 w-4" />
                    {t.chat.securityBadgesTitle}
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[11px] text-[var(--text-primary)]">
                    {[
                      "AES-256-GCM Local Vault",
                      "Referrer-Policy: no-referrer",
                      "Cache-Control: no-store",
                      "CSP + X-Frame: DENY",
                      "SSRF-Safe Side Browser",
                      "Server Rate Limiter",
                      "Overpay Spend Cap",
                    ].map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-0.5"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </div>

                {t.privacyModal.blocks.map((b) => (
                  <div
                    key={b.title}
                    className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)] p-4"
                  >
                    <div className="font-semibold text-[var(--text-primary)]">{b.title}</div>
                    <p className="mt-1">{b.body}</p>
                  </div>
                ))}

                <div className="rounded-2xl border border-[var(--border-main)] p-4">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {t.privacyModal.kzTitle}
                  </div>
                  <p className="mt-1 text-[12.5px]">{t.privacyModal.kzBody}</p>
                </div>

                <div className="flex justify-end pt-1">
                  <button
                    onClick={() => setOpenModal(null)}
                    className="rounded-full bg-[var(--btn-primary-bg)] px-5 py-2 text-[13px] font-semibold text-[var(--btn-primary-fg)]"
                  >
                    {t.privacyModal.close}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
