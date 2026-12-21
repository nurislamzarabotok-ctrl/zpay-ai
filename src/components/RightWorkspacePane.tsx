"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  FolderOpen,
  Globe,
  MessageSquarePlus,
  Plus,
  Puzzle,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Sparkles,
  X,
} from "lucide-react";
import { ArtifactFile } from "@/lib/artifacts/parser";
import { Locale } from "@/lib/i18n/translations";
import { SearchEnginePreference } from "@/lib/settings/store";
import { ArtifactStudioPane } from "./ArtifactStudioPane";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { SideBrowserPane } from "./SideBrowserPane";

export type RightTabKind = "launcher" | "browser" | "studio" | "sideQuestion" | "plugins";

export interface RightWorkspaceTab {
  id: string;
  kind: RightTabKind;
  title: string;
  url?: string;
  query?: string;
}

export interface AgentActivityItem {
  id: string;
  title: string;
  detail: string;
  status: "done" | "running";
}

interface RightWorkspacePaneProps {
  locale: Locale;
  tabs: RightWorkspaceTab[];
  activeTabId: string;
  widthPx: number;
  searchEngine: SearchEnginePreference;
  defaultViewMode: "reader" | "iframe";
  studioFiles: ArtifactFile[];
  selectedStudioPath: string | null;
  useWebSearch: boolean;
  useAmazonSearch: boolean;
  useFileGenerator: boolean;
  activityLog: AgentActivityItem[];
  onSelectTab: (id: string) => void;
  onAddTab: (kind?: RightTabKind, payload?: { url?: string; query?: string }) => void;
  onCloseTab: (id: string) => void;
  onUpdateTab: (id: string, patch: Partial<RightWorkspaceTab>) => void;
  onChangeWidth: (nextWidth: number) => void;
  onChangeSearchEngine: (engine: SearchEnginePreference) => void;
  onSelectStudioPath: (path: string | null) => void;
  onUpdateStudioFile: (path: string, content: string) => void;
  onAddStudioFiles: (files: ArtifactFile[]) => void;
  onRemoveStudioFile: (path: string) => void;
  onSendFileToChat: (file: ArtifactFile) => void;
  onFixRuntimeError?: (file: ArtifactFile, errorText: string) => void;
  onExtractBinaryFile: (file: File) => Promise<{ text: string; sha256Short: string } | null>;
  onToggleWebSearch: () => void;
  onToggleAmazonSearch: () => void;
  onToggleFileGenerator: () => void;
  onAskAiAboutPage: (promptText: string) => void;
  onRunSideQuestion: (question: string) => Promise<string>;
  onClosePane: () => void;
}

const COPY: Record<
  Locale,
  {
    searchOrUrl: string;
    toolBrowser: string;
    toolBrowserDesc: string;
    toolStudio: string;
    toolStudioDesc: string;
    toolSideQ: string;
    toolSideQDesc: string;
    toolPlugins: string;
    toolPluginsDesc: string;
    activityTitle: string;
    noActivity: string;
    newTab: string;
    hidePane: string;
    sideQHeading: string;
    sideQDesc: string;
    sideQPlaceholder: string;
    sideQAsk: string;
    pluginsHeading: string;
    pluginsDesc: string;
    pluginWebTitle: string;
    pluginWebDesc: string;
    pluginAmazonTitle: string;
    pluginAmazonDesc: string;
    pluginFilesTitle: string;
    pluginFilesDesc: string;
    onLabel: string;
    offLabel: string;
  }
> = {
  en: {
    searchOrUrl: "Search or enter a URL...",
    toolBrowser: "Private Browser",
    toolBrowserDesc: "DuckDuckGo, YouTube (No-Cookie), Figma, Wikipedia & Web",
    toolStudio: "Files & Project Studio",
    toolStudioDesc: "View/edit AI folders, upload PDF/DOCX/folder, export .zip",
    toolSideQ: "Side Question",
    toolSideQDesc: "Ask a quick side question without cluttering main chat",
    toolPlugins: "Agent Plugins",
    toolPluginsDesc: "Toggle Web Research, Amazon ($0.03), and File Generator",
    activityTitle: "AGENT ACTIVITY",
    noActivity: "No recent agent tasks yet",
    newTab: "New tab",
    hidePane: "Hide right panel",
    sideQHeading: "Side Question",
    sideQDesc: "Runs independently in RAM without polluting your main conversation.",
    sideQPlaceholder: "Ask a quick side question...",
    sideQAsk: "Ask",
    pluginsHeading: "Active Agent Plugins",
    pluginsDesc: "Enable autonomous capabilities used by ZPayAI during replies.",
    pluginWebTitle: "Private Web Research (Free)",
    pluginWebDesc: "Searches DuckDuckGo/Wikipedia privately and cites live sources.",
    pluginAmazonTitle: "Overpay Amazon Shopper ($0.03)",
    pluginAmazonDesc: "Searches live Amazon products and creates ZEC buy links.",
    pluginFilesTitle: "File, Folder & .zip Generator",
    pluginFilesDesc: "Lets AI emit real files, folders, and HTML apps straight into Studio.",
    onLabel: "On",
    offLabel: "Off",
  },
  ru: {
    searchOrUrl: "Поиск или введите URL...",
    toolBrowser: "Приватный браузер",
    toolBrowserDesc: "DuckDuckGo, YouTube (без cookie), Figma, Википедия и сайты",
    toolStudio: "Файлы и Project Studio",
    toolStudioDesc: "Папки от ИИ, загрузка PDF/DOCX/папок, Live HTML и экспорт .zip",
    toolSideQ: "Боковой вопрос",
    toolSideQDesc: "Быстрый параллельный вопрос ИИ без засорения основного чата",
    toolPlugins: "Плагины агента",
    toolPluginsDesc: "Веб-поиск, Amazon ($0.03) и генератор файлов/папок",
    activityTitle: "АКТИВНОСТЬ АГЕНТА",
    noActivity: "Задач пока нет",
    newTab: "Новая вкладка",
    hidePane: "Скрыть правую панель",
    sideQHeading: "Боковой вопрос",
    sideQDesc: "Выполняется отдельно в RAM и не смешивается с основным диалогом.",
    sideQPlaceholder: "Задайте быстрый боковой вопрос...",
    sideQAsk: "Спросить",
    pluginsHeading: "Плагины агента ZPayAI",
    pluginsDesc: "Управляйте инструментами, которые ИИ использует в ответах.",
    pluginWebTitle: "Приватный веб-поиск (бесплатно)",
    pluginWebDesc: "Ищет свежую информацию через DuckDuckGo/Википедию и даёт ссылки.",
    pluginAmazonTitle: "Поиск Amazon через Overpay ($0.03)",
    pluginAmazonDesc: "Находит реальные товары на Amazon с кнопками покупки за ZEC.",
    pluginFilesTitle: "Генератор файлов, папок и .zip",
    pluginFilesDesc: "ИИ создаёт настоящие файлы, структуру папок и HTML-приложения в Studio.",
    onLabel: "Вкл",
    offLabel: "Выкл",
  },
  kz: {
    searchOrUrl: "Іздеу немесе URL енгізіңіз...",
    toolBrowser: "Құпия браузер",
    toolBrowserDesc: "DuckDuckGo, YouTube (cookie-сіз), Figma, Уикипедия және веб",
    toolStudio: "Файлдар және Studio",
    toolStudioDesc: "ЖИ қалталары, PDF/DOCX/қалта жүктеу, Live HTML және .zip",
    toolSideQ: "Қосымша сұрақ",
    toolSideQDesc: "Негізгі чатты бұзбай жылдам бөлек сұрақ қою",
    toolPlugins: "Агент плагиндері",
    toolPluginsDesc: "Веб-іздеу, Amazon ($0.03) және файл/қалта генераторы",
    activityTitle: "АГЕНТ БЕЛСЕНДІЛІГІ",
    noActivity: "Әзірге тапсырмалар жоқ",
    newTab: "Жаңа қойынды",
    hidePane: "Оң панельді жасыру",
    sideQHeading: "Қосымша сұрақ",
    sideQDesc: "Негізгі чаттан бөлек RAM-да орындалады.",
    sideQPlaceholder: "Жылдам сұрақ жазыңыз...",
    sideQAsk: "Сұрау",
    pluginsHeading: "ZPayAI агент плагиндері",
    pluginsDesc: "ЖИ жауап беру кезінде қолданатын құралдарды қосыңыз.",
    pluginWebTitle: "Құпия веб-іздеу (тегін)",
    pluginWebDesc: "DuckDuckGo/Уикипедия арқылы өзекті деректерді іздеп, дереккөз береді.",
    pluginAmazonTitle: "Overpay Amazon іздеу ($0.03)",
    pluginAmazonDesc: "Amazon тауарларын тауып, ZEC арқылы сатып алу сілтемесін жасайды.",
    pluginFilesTitle: "Файл, қалта және .zip генераторы",
    pluginFilesDesc: "ЖИ нақты файлдарды, қалталарды және HTML беттерді Studio-ға жасайды.",
    onLabel: "Қосулы",
    offLabel: "Өшірулі",
  },
  es: {
    searchOrUrl: "Buscar o escribir URL...",
    toolBrowser: "Navegador privado",
    toolBrowserDesc: "DuckDuckGo, YouTube (sin cookies), Figma, Wikipedia y web",
    toolStudio: "Archivos y Studio",
    toolStudioDesc: "Ver/editar archivos de IA, subir PDF/DOCX/carpetas y exportar .zip",
    toolSideQ: "Pregunta lateral",
    toolSideQDesc: "Haz una consulta rápida sin recargar el chat principal",
    toolPlugins: "Plugins del agente",
    toolPluginsDesc: "Activa búsqueda web, Amazon ($0.03) y generador de archivos",
    activityTitle: "ACTIVIDAD DEL AGENTE",
    noActivity: "Sin tareas recientes",
    newTab: "Nueva pestaña",
    hidePane: "Ocultar panel derecho",
    sideQHeading: "Pregunta lateral",
    sideQDesc: "Se ejecuta aparte en RAM sin mezclar tu conversación principal.",
    sideQPlaceholder: "Haz una pregunta rápida...",
    sideQAsk: "Preguntar",
    pluginsHeading: "Plugins activos del agente",
    pluginsDesc: "Activa capacidades autónomas para las respuestas de ZPayAI.",
    pluginWebTitle: "Búsqueda web privada (Gratis)",
    pluginWebDesc: "Consulta DuckDuckGo y Wikipedia en privado citando fuentes.",
    pluginAmazonTitle: "Compras Amazon Overpay ($0.03)",
    pluginAmazonDesc: "Busca productos reales en Amazon con enlaces de compra ZEC.",
    pluginFilesTitle: "Generador de archivos y .zip",
    pluginFilesDesc: "Permite a la IA crear archivos, carpetas y apps HTML en Studio.",
    onLabel: "Sí",
    offLabel: "No",
  },
  zh: {
    searchOrUrl: "搜索或输入网址...",
    toolBrowser: "隐私浏览器",
    toolBrowserDesc: "DuckDuckGo、无 Cookie YouTube、Figma、维基百科及网页",
    toolStudio: "文件与项目工作室",
    toolStudioDesc: "查看/编辑 AI 文件夹、上传 PDF/DOCX/文件夹并导出 .zip",
    toolSideQ: "侧栏快问",
    toolSideQDesc: "快速提问而不打乱主对话上下文",
    toolPlugins: "智能体插件",
    toolPluginsDesc: "切换网页搜索、Amazon ($0.03) 与文件生成器",
    activityTitle: "代理执行记录",
    noActivity: "暂无近期任务",
    newTab: "新标签页",
    hidePane: "隐藏右侧面板",
    sideQHeading: "侧栏快问",
    sideQDesc: "在内存中独立运行，不干扰主对话内容。",
    sideQPlaceholder: "输入快速问题...",
    sideQAsk: "提问",
    pluginsHeading: "已启用的代理插件",
    pluginsDesc: "控制 ZPayAI 回复时可调用的自主工具。",
    pluginWebTitle: "隐私网页搜索（免费）",
    pluginWebDesc: "通过 DuckDuckGo/维基百科私密检索并附带实时来源。",
    pluginAmazonTitle: "Overpay Amazon 购物 ($0.03)",
    pluginAmazonDesc: "检索 Amazon 真实商品并生成 ZEC 购买链接。",
    pluginFilesTitle: "文件、文件夹与 .zip 生成器",
    pluginFilesDesc: "让 AI 直接在 Studio 中输出真实代码、文档和 HTML 应用。",
    onLabel: "开",
    offLabel: "关",
  },
  de: {
    searchOrUrl: "Suchen oder URL eingeben...",
    toolBrowser: "Privater Browser",
    toolBrowserDesc: "DuckDuckGo, YouTube (ohne Cookies), Figma, Wikipedia & Web",
    toolStudio: "Dateien & Studio",
    toolStudioDesc: "KI-Ordner ansehen/bearbeiten, PDF/DOCX/Ordner laden, .zip exportieren",
    toolSideQ: "Nebenfrage",
    toolSideQDesc: "Schnelle Rückfrage stellen ohne den Hauptchat zu überladen",
    toolPlugins: "Agenten-Plugins",
    toolPluginsDesc: "Websuche, Amazon ($0.03) und Dateigenerator umschalten",
    activityTitle: "AGENTEN-AKTIVITÄT",
    noActivity: "Noch keine Aufgaben",
    newTab: "Neuer Tab",
    hidePane: "Rechtes Panel ausblenden",
    sideQHeading: "Nebenfrage",
    sideQDesc: "Läuft isoliert im RAM ohne deinen Hauptchat zu beeinflussen.",
    sideQPlaceholder: "Kurze Nebenfrage stellen...",
    sideQAsk: "Fragen",
    pluginsHeading: "Aktive Agenten-Plugins",
    pluginsDesc: "Autonome Werkzeuge für ZPayAI-Antworten verwalten.",
    pluginWebTitle: "Private Websuche (Kostenlos)",
    pluginWebDesc: "Durchsucht DuckDuckGo/Wikipedia privat mit Live-Quellen.",
    pluginAmazonTitle: "Overpay Amazon-Suche ($0.03)",
    pluginAmazonDesc: "Findet echte Amazon-Produkte mit ZEC-Kauflinks.",
    pluginFilesTitle: "Datei-, Ordner- & .zip-Generator",
    pluginFilesDesc: "Erzeugt echte Dateien, Ordner und HTML-Apps direkt im Studio.",
    onLabel: "An",
    offLabel: "Aus",
  },
  fr: {
    searchOrUrl: "Rechercher ou saisir une URL...",
    toolBrowser: "Navigateur privé",
    toolBrowserDesc: "DuckDuckGo, YouTube (sans cookie), Figma, Wikipédia & Web",
    toolStudio: "Fichiers & Studio",
    toolStudioDesc: "Voir/éditer les dossiers IA, importer PDF/DOCX/dossiers, exporter .zip",
    toolSideQ: "Question rapide",
    toolSideQDesc: "Posez une question à part sans encombrer le chat principal",
    toolPlugins: "Plugins de l'agent",
    toolPluginsDesc: "Activer recherche web, Amazon ($0.03) et générateur de fichiers",
    activityTitle: "ACTIVITÉ DE L'AGENT",
    noActivity: "Aucune tâche récente",
    newTab: "Nouvel onglet",
    hidePane: "Masquer le panneau droit",
    sideQHeading: "Question rapide",
    sideQDesc: "S'exécute séparément en RAM sans polluer votre conversation.",
    sideQPlaceholder: "Posez une question rapide...",
    sideQAsk: "Demander",
    pluginsHeading: "Plugins d'agent actifs",
    pluginsDesc: "Activez les outils autonomes utilisés par ZPayAI.",
    pluginWebTitle: "Recherche web privée (Gratuit)",
    pluginWebDesc: "Interroge DuckDuckGo/Wikipédia en privé avec sources en direct.",
    pluginAmazonTitle: "Amazon via Overpay ($0.03)",
    pluginAmazonDesc: "Recherche de vrais produits Amazon avec liens d'achat ZEC.",
    pluginFilesTitle: "Générateur de fichiers & .zip",
    pluginFilesDesc: "Permet à l'IA de créer fichiers, dossiers et apps HTML dans Studio.",
    onLabel: "Actif",
    offLabel: "Off",
  },
  tr: {
    searchOrUrl: "Ara veya URL girin...",
    toolBrowser: "Gizli Tarayıcı",
    toolBrowserDesc: "DuckDuckGo, YouTube (çerezsiz), Figma, Vikipedi ve web",
    toolStudio: "Dosyalar ve Stüdyo",
    toolStudioDesc: "YZ dosyalarını düzenle, PDF/DOCX/klasör yükle, .zip dışa aktar",
    toolSideQ: "Yan Soru",
    toolSideQDesc: "Ana sohbeti dağıtmadan hızlı bir yan soru sorun",
    toolPlugins: "Ajan Eklentileri",
    toolPluginsDesc: "Web araması, Amazon ($0.03) ve dosya oluşturucuyu yönetin",
    activityTitle: "AJAN ETKİNLİĞİ",
    noActivity: "Henüz görev yok",
    newTab: "Yeni sekme",
    hidePane: "Sağ paneli gizle",
    sideQHeading: "Yan Soru",
    sideQDesc: "Ana sohbetinizi etkilemeden RAM içinde bağımsız çalışır.",
    sideQPlaceholder: "Hızlı bir soru yazın...",
    sideQAsk: "Sor",
    pluginsHeading: "Aktif Ajan Eklentileri",
    pluginsDesc: "ZPayAI yanıtlarında kullanılan otonom araçları yönetin.",
    pluginWebTitle: "Gizli Web Araması (Ücretsiz)",
    pluginWebDesc: "DuckDuckGo/Vikipedi üzerinden gizlice arama yapar ve kaynak verir.",
    pluginAmazonTitle: "Overpay Amazon Alışveriş ($0.03)",
    pluginAmazonDesc: "Gerçek Amazon ürünlerini bulur ve ZEC satın alma bağlantısı oluşturur.",
    pluginFilesTitle: "Dosya, Klasör ve .zip Oluşturucu",
    pluginFilesDesc: "YZ'nin doğrudan Stüdyo'da gerçek dosya ve HTML uygulamaları üretmesini sağlar.",
    onLabel: "Açık",
    offLabel: "Kapalı",
  },
};

export function RightWorkspacePane(props: RightWorkspacePaneProps) {
  const {
    locale,
    tabs,
    activeTabId,
    widthPx,
    searchEngine,
    defaultViewMode,
    studioFiles,
    selectedStudioPath,
    useWebSearch,
    useAmazonSearch,
    useFileGenerator,
    activityLog,
    onSelectTab,
    onAddTab,
    onCloseTab,
    onUpdateTab,
    onChangeWidth,
    onChangeSearchEngine,
    onSelectStudioPath,
    onUpdateStudioFile,
    onAddStudioFiles,
    onRemoveStudioFile,
    onSendFileToChat,
    onFixRuntimeError,
    onExtractBinaryFile,
    onToggleWebSearch,
    onToggleAmazonSearch,
    onToggleFileGenerator,
    onAskAiAboutPage,
    onRunSideQuestion,
    onClosePane,
  } = props;

  const c = COPY[locale];
  const [launcherInput, setLauncherInput] = useState("");
  const [sideQInput, setSideQInput] = useState("");
  const [sideQAnswer, setSideQAnswer] = useState<string | null>(null);
  const [sideQBusy, setSideQBusy] = useState(false);

  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const handleLauncherSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = launcherInput.trim();
    if (!cleaned || !activeTab) return;
    const isUrl =
      !/\s/.test(cleaned) &&
      (/^https?:\/\//i.test(cleaned) || /^[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})(\/.*)?$/.test(cleaned));
    if (isUrl) {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      onUpdateTab(activeTab.id, { kind: "browser", url: normalized, query: undefined, title: normalized });
    } else {
      onUpdateTab(activeTab.id, { kind: "browser", query: cleaned, url: undefined, title: cleaned });
    }
    setLauncherInput("");
  };

  const handleAskSideQ = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = sideQInput.trim();
    if (!q || sideQBusy) return;
    setSideQBusy(true);
    try {
      const ans = await onRunSideQuestion(q);
      setSideQAnswer(ans);
    } finally {
      setSideQBusy(false);
    }
  };

  return (
    <div className="theme-surface flex h-full w-full max-w-full flex-col border-l border-[var(--border-main)] bg-[var(--bg-sidebar)]/98 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:bg-[var(--bg-sidebar)]/95 lg:pt-0 lg:pb-0">
      {/* ANTIGRAVITY-STYLE MULTI-TAB STRIP */}
      <div className="flex h-12 shrink-0 items-center justify-between gap-1.5 border-b border-[var(--border-main)] px-2 sm:px-2.5">
        <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto py-1">
          {tabs.map((tab) => {
            const isActive = tab.id === activeTab?.id;
            return (
              <div
                key={tab.id}
                onClick={() => onSelectTab(tab.id)}
                className={`group flex max-w-[155px] shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11.5px] font-medium transition ${
                  isActive
                    ? "border-[var(--border-strong)] bg-[var(--bg-card)] text-[var(--text-primary)] shadow-2xs"
                    : "border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/60 hover:text-[var(--text-primary)]"
                }`}
              >
                {tab.kind === "browser" && <Globe className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />}
                {tab.kind === "studio" && <FolderOpen className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />}
                {tab.kind === "sideQuestion" && (
                  <MessageSquarePlus className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />
                )}
                {tab.kind === "plugins" && <Puzzle className="h-3 w-3 shrink-0 text-[var(--accent-gold)]" />}
                {tab.kind === "launcher" && <Plus className="h-3 w-3 shrink-0 text-[var(--text-muted)]" />}
                <span className="truncate">{tab.title}</span>
                {tabs.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    aria-label="Close tab"
                    className="shrink-0 rounded-full p-0.5 opacity-60 hover:opacity-100"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            );
          })}

          <button
            onClick={() => onAddTab("launcher")}
            title={c.newTab}
            aria-label={c.newTab}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-card)] hover:text-[var(--text-primary)]"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Width Presets S/M/L + Hide Right Panel */}
        <div className="flex shrink-0 items-center gap-1">
          <div className="hidden items-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[10px] font-semibold lg:inline-flex">
            {[
              { label: "S", w: 390 },
              { label: "M", w: 500 },
              { label: "L", w: 660 },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => onChangeWidth(p.w)}
                className={`rounded-full px-1.5 py-0.5 transition ${
                  Math.abs(widthPx - p.w) <= 35
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            onClick={onClosePane}
            aria-label={c.hidePane}
            title={c.hidePane}
            className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* TAB CONTENT */}
      <div className="min-h-0 flex-1 overflow-hidden">
        {/* 1. NEW TAB LAUNCHER (Exact Antigravity Inspiration!) */}
        {activeTab?.kind === "launcher" && (
          <div className="animate-tab-enter flex h-full flex-col overflow-y-auto px-5 py-6">
            <form onSubmit={handleLauncherSearch} className="mb-5">
              <div className="relative flex items-center">
                <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-[var(--text-muted)]" />
                <input
                  type="text"
                  value={launcherInput}
                  onChange={(e) => setLauncherInput(e.target.value)}
                  placeholder={c.searchOrUrl}
                  className="w-full rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-card)] py-2.5 pr-4 pl-10 text-[13px] text-[var(--text-primary)] shadow-2xs outline-none focus:border-[var(--accent-gold)]"
                />
              </div>
            </form>

            <div className="space-y-1.5">
              {[
                {
                  kind: "browser" as const,
                  icon: Globe,
                  title: c.toolBrowser,
                  desc: c.toolBrowserDesc,
                },
                {
                  kind: "studio" as const,
                  icon: FolderOpen,
                  title: c.toolStudio,
                  desc: c.toolStudioDesc,
                  badge: studioFiles.length > 0 ? String(studioFiles.length) : undefined,
                },
                {
                  kind: "sideQuestion" as const,
                  icon: MessageSquarePlus,
                  title: c.toolSideQ,
                  desc: c.toolSideQDesc,
                },
                {
                  kind: "plugins" as const,
                  icon: Puzzle,
                  title: c.toolPlugins,
                  desc: c.toolPluginsDesc,
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.kind}
                    onClick={() =>
                      onUpdateTab(activeTab.id, { kind: item.kind, title: item.title })
                    }
                    className="flex w-full items-start gap-3 rounded-2xl border border-transparent px-3 py-2.5 text-left transition hover:border-[var(--border-main)] hover:bg-[var(--bg-card)]"
                  >
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--accent-gold)] shadow-2xs">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                        <span>{item.title}</span>
                        {item.badge && (
                          <span className="rounded-full bg-[var(--accent-gold-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--text-primary)]">
                            {item.badge}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[var(--text-secondary)]">
                        {item.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Agent Activity Feed (like Antigravity's Subagents / Background Tasks!) */}
            <div className="mt-6 border-t border-[var(--border-main)] pt-4">
              <div className="mb-2 flex items-center justify-between px-1 text-[10.5px] font-semibold tracking-wider text-[var(--text-muted)]">
                <span>{c.activityTitle}</span>
                <span>{activityLog.length}</span>
              </div>
              {activityLog.length === 0 ? (
                <div className="px-1 text-[12px] text-[var(--text-muted)]">{c.noActivity}</div>
              ) : (
                <div className="space-y-1.5">
                  {activityLog.slice(0, 8).map((act) => (
                    <div
                      key={act.id}
                      className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-[12px] text-[var(--text-secondary)]"
                    >
                      {act.status === "running" ? (
                        <RefreshCw className="h-3.5 w-3.5 shrink-0 animate-spin text-[var(--accent-gold)]" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-green)]" />
                      )}
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {act.title}
                      </span>
                      <span className="ml-auto shrink-0 font-mono text-[10.5px] text-[var(--text-muted)]">
                        {act.detail}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 2. PRIVATE BROWSER TAB */}
        {activeTab?.kind === "browser" && (
          <SideBrowserPane
            key={activeTab.id}
            locale={locale}
            initialUrl={activeTab.url}
            initialQuery={activeTab.query}
            searchEngine={searchEngine}
            defaultViewMode={defaultViewMode}
            onChangeSearchEngine={onChangeSearchEngine}
            onTitleChange={(nextTitle) => {
              const clipped = nextTitle.slice(0, 26);
              if (clipped && clipped !== activeTab.title) {
                onUpdateTab(activeTab.id, { title: clipped });
              }
            }}
            onAskAiAboutPage={onAskAiAboutPage}
          />
        )}

        {/* 3. FILES & PROJECT STUDIO TAB */}
        {activeTab?.kind === "studio" && (
          <ArtifactStudioPane
            locale={locale}
            files={studioFiles}
            selectedPath={selectedStudioPath}
            onSelectPath={onSelectStudioPath}
            onUpdateFileContent={onUpdateStudioFile}
            onAddFiles={onAddStudioFiles}
            onRemoveFile={onRemoveStudioFile}
            onSendFileToChat={onSendFileToChat}
            onFixRuntimeError={onFixRuntimeError}
            onExtractBinaryFile={onExtractBinaryFile}
          />
        )}

        {/* 4. SIDE QUESTION TAB */}
        {activeTab?.kind === "sideQuestion" && (
          <div className="animate-tab-enter flex h-full flex-col p-4">
            <div className="mb-3">
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {c.sideQHeading}
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{c.sideQDesc}</p>
            </div>
            <form onSubmit={(e) => void handleAskSideQ(e)} className="flex gap-2">
              <input
                type="text"
                value={sideQInput}
                onChange={(e) => setSideQInput(e.target.value)}
                placeholder={c.sideQPlaceholder}
                className="min-w-0 flex-1 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              />
              <button
                type="submit"
                disabled={sideQBusy || !sideQInput.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[var(--btn-primary-bg)] px-3.5 py-2 text-[12px] font-semibold text-[var(--btn-primary-fg)] disabled:opacity-40"
              >
                {sideQBusy ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                {c.sideQAsk}
              </button>
            </form>
            <div className="mt-4 min-h-0 flex-1 overflow-y-auto">
              {sideQAnswer && (
                <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
                  <MarkdownRenderer content={sideQAnswer} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* 5. AGENT PLUGINS TAB */}
        {activeTab?.kind === "plugins" && (
          <div className="animate-tab-enter h-full space-y-3 overflow-y-auto p-4">
            <div>
              <h3 className="text-[15px] font-semibold text-[var(--text-primary)]">
                {c.pluginsHeading}
              </h3>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">{c.pluginsDesc}</p>
            </div>

            {[
              {
                title: c.pluginWebTitle,
                desc: c.pluginWebDesc,
                icon: Globe,
                enabled: useWebSearch,
                onToggle: onToggleWebSearch,
              },
              {
                title: c.pluginAmazonTitle,
                desc: c.pluginAmazonDesc,
                icon: ShoppingBag,
                enabled: useAmazonSearch,
                onToggle: onToggleAmazonSearch,
              },
              {
                title: c.pluginFilesTitle,
                desc: c.pluginFilesDesc,
                icon: Sparkles,
                enabled: useFileGenerator,
                onToggle: onToggleFileGenerator,
              },
            ].map((pl) => {
              const Icon = pl.icon;
              return (
                <div
                  key={pl.title}
                  className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3.5"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[var(--text-primary)]">
                        {pl.title}
                      </div>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                        {pl.desc}
                      </p>
                    </div>
                  </div>
                  <button
                    role="switch"
                    aria-checked={pl.enabled}
                    onClick={pl.onToggle}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      pl.enabled ? "bg-[var(--accent-gold)]" : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        pl.enabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
