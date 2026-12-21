"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Home,
  Link2,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  SquareArrowOutUpRight,
  Youtube,
} from "lucide-react";
import { resolvePlatformEmbed } from "@/lib/browser/embedResolver";
import { Locale } from "@/lib/i18n/translations";
import { SearchEnginePreference } from "@/lib/settings/store";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface SideBrowserPaneProps {
  locale: Locale;
  initialUrl?: string;
  initialQuery?: string;
  searchEngine: SearchEnginePreference;
  defaultViewMode: "reader" | "iframe";
  onChangeSearchEngine: (engine: SearchEnginePreference) => void;
  onTitleChange?: (title: string) => void;
  onAskAiAboutPage: (promptText: string) => void;
}

interface PreviewResponse {
  url: string;
  hostname: string;
  status: number;
  title: string;
  format: "markdown" | "reader";
  iframeBlocked: boolean;
  heroImage?: string | null;
  links?: Array<{ label: string; url: string }>;
  content: string;
}

interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  thumbnail?: string;
  channel?: string;
  duration?: string;
  source: string;
}

type HistoryEntry =
  | { type: "home" }
  | { type: "search"; query: string; engine: SearchEnginePreference }
  | { type: "page"; url: string };

const QUICK_LAUNCH_TILES: Array<
  | { kind: "search"; label: string; desc: string; query: string; engine: SearchEnginePreference; accent: string }
  | { kind: "url"; label: string; desc: string; url: string; accent: string }
> = [
  {
    kind: "search",
    label: "YouTube",
    desc: "Живой поиск видео (без cookie)",
    query: "Zcash privacy explained",
    engine: "youtube",
    accent: "#FF0033",
  },
  {
    kind: "url",
    label: "Overpay",
    desc: "Приватный ZEC API и магазин",
    url: "https://overpay.com/llms.txt",
    accent: "#16A34A",
  },
  {
    kind: "url",
    label: "buildz.cash",
    desc: "Zcash Build Weekend",
    url: "https://buildz.cash",
    accent: "#C9972B",
  },
  {
    kind: "url",
    label: "Wikipedia",
    desc: "Энциклопедия без трекеров",
    url: "https://en.wikipedia.org/wiki/Zcash",
    accent: "#2563EB",
  },
  {
    kind: "url",
    label: "ZecHub",
    desc: "База знаний Zcash",
    url: "https://zechub.wiki",
    accent: "#D97706",
  },
  {
    kind: "url",
    label: "OpenStreetMap",
    desc: "Приватные карты мира",
    url: "https://www.openstreetmap.org",
    accent: "#0D9488",
  },
];

const BROWSER_COPY: Record<
  Locale,
  {
    reader: string;
    liveWeb: string;
    openExternal: string;
    popoutWindow: string;
    loading: string;
    searching: string;
    iframeBlockedNote: string;
    searchPlaceholder: string;
    startHeading: string;
    startSub: string;
    searchBtn: string;
    resultsFor: string;
    noResults: string;
    askAi: string;
    askAiVideo: string;
    bookmarksTitle: string;
    pageLinksTitle: string;
    engineDdg: string;
    engineYt: string;
    engineWiki: string;
    engineOverpay: string;
    nativeEmbedBadge: string;
  }
> = {
  en: {
    reader: "Reader",
    liveWeb: "Live Web",
    openExternal: "Open in new tab",
    popoutWindow: "Open side mini-window",
    loading: "Loading privately (no cookies, no referrer)...",
    searching: "Searching privately...",
    iframeBlockedNote: "Website blocks iframes — opened in Private Reader with clickable links.",
    searchPlaceholder: "Search Google/DDG, YouTube, or enter URL...",
    startHeading: "Private Browser",
    startSub:
      "Search DuckDuckGo, real playable YouTube (No-Cookie), Wikipedia, or Overpay — or open Figma, Vimeo, Spotify, CodePen, Maps, and web pages.",
    searchBtn: "Search",
    resultsFor: "Results for",
    noResults: "No results found. Try another keyword or switch engine.",
    askAi: "Ask AI about page",
    askAiVideo: "Discuss video with AI",
    bookmarksTitle: "Shortcuts",
    pageLinksTitle: "Links on page (browse inside pane)",
    engineDdg: "Web (DDG)",
    engineYt: "YouTube",
    engineWiki: "Wikipedia",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Play here",
  },
  ru: {
    reader: "Чтение",
    liveWeb: "Веб-фрейм",
    openExternal: "В новой вкладке",
    popoutWindow: "Мини-окно рядом",
    loading: "Приватная загрузка (без cookie и referrer)...",
    searching: "Приватный поиск...",
    iframeBlockedNote: "Сайт запрещает iframe — открыт Приватный ридер с кликабельными ссылками.",
    searchPlaceholder: "Поиск в сети, на YouTube или введите адрес URL...",
    startHeading: "Приватный браузер",
    startSub:
      "Ищите в DuckDuckGo, на YouTube (видео играют прямо здесь без cookie), в Википедии или Overpay — либо вставляйте ссылки любых платформ.",
    searchBtn: "Найти",
    resultsFor: "Результаты по запросу",
    noResults: "Ничего не найдено. Попробуйте другой запрос или смените поисковик.",
    askAi: "Спросить ИИ о странице",
    askAiVideo: "Обсудить видео с ИИ",
    bookmarksTitle: "Быстрый доступ",
    pageLinksTitle: "Ссылки на странице (переход внутри браузера)",
    engineDdg: "Веб (DDG)",
    engineYt: "YouTube",
    engineWiki: "Википедия",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Смотреть здесь",
  },
  kz: {
    reader: "Оқу",
    liveWeb: "Веб-фрейм",
    openExternal: "Жаңа қойындыда",
    popoutWindow: "Бөлек шағын терезе",
    loading: "Құпия жүктелуде (cookie және referrer жоқ)...",
    searching: "Құпия іздеу...",
    iframeBlockedNote: "Бұл сайт iframe-ді шектейді — басылатын сілтемелері бар Құпия оқу ашылды.",
    searchPlaceholder: "Веб, YouTube іздеу немесе URL мекенжайын енгізіңіз...",
    startHeading: "Құпия браузер",
    startSub:
      "DuckDuckGo, YouTube (видео cookie-сіз осында ойнайды), Уикипедия немесе Overpay арқылы іздеңіз.",
    searchBtn: "Іздеу",
    resultsFor: "Іздеу нәтижелері:",
    noResults: "Нәтиже табылмады. Басқа сұрау енгізіп көріңіз.",
    askAi: "ЖИ-ден бет туралы сұрау",
    askAiVideo: "Видеоны ЖИ-мен талқылау",
    bookmarksTitle: "Жылдам өту",
    pageLinksTitle: "Беттегі сілтемелер (ішкі ауысу)",
    engineDdg: "Веб (DDG)",
    engineYt: "YouTube",
    engineWiki: "Уикипедия",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Осында көру",
  },
  es: {
    reader: "Lector",
    liveWeb: "Web en vivo",
    openExternal: "Abrir en pestaña nueva",
    popoutWindow: "Ventana lateral",
    loading: "Cargando en privado (sin cookies ni referrer)...",
    searching: "Buscando en privado...",
    iframeBlockedNote: "Este sitio bloquea iframes — abierto en Lector Privado con enlaces clicables.",
    searchPlaceholder: "Buscar en la web, YouTube o escribir URL...",
    startHeading: "Navegador privado",
    startSub: "Busca en DuckDuckGo, YouTube (sin cookies), Wikipedia u Overpay.",
    searchBtn: "Buscar",
    resultsFor: "Resultados para",
    noResults: "Sin resultados. Prueba otra búsqueda o cambia de motor.",
    askAi: "Preguntar a la IA sobre la página",
    askAiVideo: "Comentar vídeo con la IA",
    bookmarksTitle: "Accesos rápidos",
    pageLinksTitle: "Enlaces en la página",
    engineDdg: "Web (DDG)",
    engineYt: "YouTube",
    engineWiki: "Wikipedia",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Reproducir aquí",
  },
  zh: {
    reader: "阅读模式",
    liveWeb: "网页视图",
    openExternal: "新标签页打开",
    popoutWindow: "独立小窗",
    loading: "隐私加载中（无 Cookie、无来源追踪）...",
    searching: "隐私搜索中...",
    iframeBlockedNote: "该网站禁止内嵌框架 — 已切换为隐私阅读模式。",
    searchPlaceholder: "搜索网页、YouTube 或输入网址...",
    startHeading: "隐私浏览器",
    startSub: "支持 DuckDuckGo、无 Cookie YouTube、维基百科、Overpay 及任意网址。",
    searchBtn: "搜索",
    resultsFor: "搜索结果：",
    noResults: "未找到结果，请更换关键词或搜索引擎。",
    askAi: "让 AI 解读此页面",
    askAiVideo: "与 AI 讨论此视频",
    bookmarksTitle: "快捷入口",
    pageLinksTitle: "页面链接（窗口内浏览）",
    engineDdg: "网页 (DDG)",
    engineYt: "YouTube",
    engineWiki: "维基百科",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "在此播放",
  },
  de: {
    reader: "Leser",
    liveWeb: "Live-Web",
    openExternal: "In neuem Tab öffnen",
    popoutWindow: "Seitenfenster öffnen",
    loading: "Privat laden (ohne Cookies, ohne Referrer)...",
    searching: "Private Suche...",
    iframeBlockedNote: "Website blockiert iframes — im Privaten Reader geöffnet.",
    searchPlaceholder: "Web, YouTube durchsuchen oder URL eingeben...",
    startHeading: "Privater Browser",
    startSub: "Durchsuche DuckDuckGo, YouTube (ohne Cookies), Wikipedia oder Overpay.",
    searchBtn: "Suchen",
    resultsFor: "Ergebnisse für",
    noResults: "Keine Ergebnisse gefunden. Anderen Begriff versuchen.",
    askAi: "KI zu dieser Seite fragen",
    askAiVideo: "Video mit KI besprechen",
    bookmarksTitle: "Schnellzugriff",
    pageLinksTitle: "Links auf der Seite",
    engineDdg: "Web (DDG)",
    engineYt: "YouTube",
    engineWiki: "Wikipedia",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Hier abspielen",
  },
  fr: {
    reader: "Lecteur",
    liveWeb: "Web direct",
    openExternal: "Ouvrir dans un onglet",
    popoutWindow: "Mini-fenêtre",
    loading: "Chargement privé (sans cookies ni référent)...",
    searching: "Recherche privée...",
    iframeBlockedNote: "Ce site bloque les iframes — ouvert en Lecteur Privé avec liens cliquables.",
    searchPlaceholder: "Rechercher sur le Web, YouTube ou saisir une URL...",
    startHeading: "Navigateur privé",
    startSub: "Explorez DuckDuckGo, YouTube (sans cookie), Wikipédia ou Overpay.",
    searchBtn: "Chercher",
    resultsFor: "Résultats pour",
    noResults: "Aucun résultat. Essayez un autre terme.",
    askAi: "Interroger l'IA sur la page",
    askAiVideo: "Discuter de la vidéo avec l'IA",
    bookmarksTitle: "Raccourcis",
    pageLinksTitle: "Liens de la page",
    engineDdg: "Web (DDG)",
    engineYt: "YouTube",
    engineWiki: "Wikipédia",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Lire ici",
  },
  tr: {
    reader: "Okuyucu",
    liveWeb: "Canlı Web",
    openExternal: "Yeni sekmede aç",
    popoutWindow: "Yan pencere",
    loading: "Gizlice yükleniyor (çerezsiz, yönlendiricisiz)...",
    searching: "Gizlice aranıyor...",
    iframeBlockedNote: "Site iframe'i engelliyor — tıklanabilir bağlantılarla Gizli Okuyucu açıldı.",
    searchPlaceholder: "Web, YouTube'da ara veya URL girin...",
    startHeading: "Gizli Tarayıcı",
    startSub: "DuckDuckGo, çerezsiz YouTube, Vikipedi veya Overpay üzerinden arayın.",
    searchBtn: "Ara",
    resultsFor: "Arama sonuçları:",
    noResults: "Sonuç bulunamadı. Başka bir anahtar kelime deneyin.",
    askAi: "Sayfayı YZ'ye sor",
    askAiVideo: "Videoyu YZ ile incele",
    bookmarksTitle: "Kısayollar",
    pageLinksTitle: "Sayfadaki bağlantılar",
    engineDdg: "Web (DDG)",
    engineYt: "YouTube",
    engineWiki: "Vikipedi",
    engineOverpay: "Overpay",
    nativeEmbedBadge: "Burada oynat",
  },
};

function looksLikeUrl(input: string): boolean {
  const s = input.trim();
  if (!s || /\s/.test(s)) return false;
  if (/^https?:\/\//i.test(s)) return true;
  return /^[a-zA-Z0-9-]+(\.[a-zA-Z]{2,})(\/.*)?$/.test(s);
}

export function SideBrowserPane({
  locale,
  initialUrl,
  initialQuery,
  searchEngine,
  defaultViewMode,
  onChangeSearchEngine,
  onTitleChange,
  onAskAiAboutPage,
}: SideBrowserPaneProps) {
  const c = BROWSER_COPY[locale];
  const [omniInput, setOmniInput] = useState(initialUrl || initialQuery || "");
  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    if (initialUrl) return [{ type: "home" }, { type: "page", url: initialUrl }];
    if (initialQuery)
      return [{ type: "home" }, { type: "search", query: initialQuery, engine: searchEngine }];
    return [{ type: "home" }];
  });
  const [histIndex, setHistIndex] = useState<number>(initialUrl || initialQuery ? 1 : 0);
  const [viewMode, setViewMode] = useState<"reader" | "iframe">(defaultViewMode);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searchEngineUsed, setSearchEngineUsed] = useState<string>(searchEngine);
  const [error, setError] = useState<string | null>(null);
  const onTitleChangeRef = useRef(onTitleChange);
  onTitleChangeRef.current = onTitleChange;

  const currentEntry = history[histIndex] || { type: "home" };

  const resolvedEmbed = useMemo(() => {
    if (currentEntry.type !== "page") return null;
    return resolvePlatformEmbed(currentEntry.url);
  }, [currentEntry]);

  useEffect(() => {
    setViewMode(defaultViewMode);
  }, [defaultViewMode]);

  const fetchPage = useCallback(
    async (targetUrl: string) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/browser-preview?url=${encodeURIComponent(targetUrl)}`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Could not load page.");
          setPreview(null);
          return;
        }
        const parsed = data as PreviewResponse;
        setPreview(parsed);
        onTitleChangeRef.current?.(parsed.title || parsed.hostname);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Network error loading page.");
        setPreview(null);
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const fetchSearch = useCallback(
    async (query: string, engine: SearchEnginePreference) => {
      setLoading(true);
      setError(null);
      onTitleChangeRef.current?.(engine === "youtube" ? `YouTube: ${query}` : query);
      try {
        const res = await fetch(
          `/api/browser-search?q=${encodeURIComponent(query)}&engine=${encodeURIComponent(
            engine
          )}&lang=${encodeURIComponent(locale)}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Private search failed.");
          setSearchResults([]);
          return;
        }
        setSearchResults(Array.isArray(data.results) ? data.results : []);
        setSearchEngineUsed(data.engine || engine);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Search network error.");
        setSearchResults([]);
      } finally {
        setLoading(false);
      }
    },
    [locale]
  );

  useEffect(() => {
    if (currentEntry.type === "home") {
      setOmniInput("");
      setError(null);
      setLoading(false);
      onTitleChangeRef.current?.(locale === "en" ? "Browser" : "Браузер");
    } else if (currentEntry.type === "page") {
      setOmniInput(currentEntry.url);
      const embed = resolvePlatformEmbed(currentEntry.url);
      if (embed) {
        onTitleChangeRef.current?.(embed.label);
        setLoading(false);
        setError(null);
      } else {
        void fetchPage(currentEntry.url);
      }
    } else if (currentEntry.type === "search") {
      setOmniInput(currentEntry.query);
      void fetchSearch(currentEntry.query, currentEntry.engine);
    }
  }, [currentEntry, fetchPage, fetchSearch, locale]);

  const pushEntry = (entry: HistoryEntry) => {
    setHistory((prev) => {
      const sliced = prev.slice(0, histIndex + 1);
      const next = [...sliced, entry];
      setHistIndex(next.length - 1);
      return next;
    });
  };

  const handleOmniSubmit = (rawValue: string, forcedEngine?: SearchEnginePreference) => {
    const cleaned = rawValue.trim();
    if (!cleaned) return;
    if (!forcedEngine && looksLikeUrl(cleaned)) {
      const normalized = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${cleaned}`;
      // If user typed bare "youtube.com", open live YouTube search feed so videos actually play!
      if (/^https?:\/\/(www\.|m\.)?youtube\.com\/?$/i.test(normalized)) {
        onChangeSearchEngine("youtube");
        pushEntry({ type: "search", query: "Zcash privacy explained", engine: "youtube" });
        return;
      }
      pushEntry({ type: "page", url: normalized });
    } else {
      pushEntry({
        type: "search",
        query: cleaned,
        engine: forcedEngine || searchEngine,
      });
    }
  };

  const canGoBack = histIndex > 0;
  const canGoForward = histIndex < history.length - 1;

  const openPopout = (targetUrl: string) => {
    window.open(targetUrl, "zpayai_popout", "width=540,height=760,noopener,noreferrer");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Chrome-Style Sleek Navigation Toolbar */}
      <div className="border-b border-[var(--border-main)] bg-[var(--bg-card)]/65 px-3 py-2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleOmniSubmit(omniInput);
          }}
          className="flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => canGoBack && setHistIndex((i) => i - 1)}
            disabled={!canGoBack}
            aria-label="Back"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => canGoForward && setHistIndex((i) => i + 1)}
            disabled={!canGoForward}
            aria-label="Forward"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
          >
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (currentEntry.type === "page" && !resolvedEmbed) void fetchPage(currentEntry.url);
              else if (currentEntry.type === "search")
                void fetchSearch(currentEntry.query, currentEntry.engine);
            }}
            disabled={currentEntry.type === "home"}
            aria-label="Refresh"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-30"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={() => pushEntry({ type: "home" })}
            aria-label="Home"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
          >
            <Home className="h-3.5 w-3.5" />
          </button>

          {/* Chrome-Style Omnibox */}
          <div className="relative flex min-w-0 flex-1 items-center rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-2.5 py-1 focus-within:border-[var(--accent-gold)] focus-within:bg-[var(--bg-card)]">
            {currentEntry.type === "page" ? (
              <Lock className="mr-1.5 h-3 w-3 shrink-0 text-[var(--accent-green)]" />
            ) : (
              <Search className="mr-1.5 h-3 w-3 shrink-0 text-[var(--text-muted)]" />
            )}
            <input
              type="text"
              value={omniInput}
              onChange={(e) => setOmniInput(e.target.value)}
              placeholder={c.searchPlaceholder}
              className="min-w-0 flex-1 bg-transparent text-[12px] text-[var(--text-primary)] outline-none"
            />
          </div>

          {currentEntry.type === "page" && (
            <>
              <button
                type="button"
                onClick={() => openPopout(currentEntry.url)}
                title={c.popoutWindow}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <SquareArrowOutUpRight className="h-3.5 w-3.5" />
              </button>
              <a
                href={currentEntry.url}
                target="_blank"
                rel="noreferrer"
                title={c.openExternal}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </>
          )}
        </form>

        {/* Engine Switcher + Reader/Web Mode */}
        <div className="no-scrollbar mt-2 flex items-center justify-between gap-1.5 overflow-x-auto">
          <div className="inline-flex shrink-0 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[10.5px]">
            {(
              [
                { id: "duckduckgo", label: c.engineDdg },
                { id: "youtube", label: c.engineYt },
                { id: "wikipedia", label: c.engineWiki },
                { id: "overpay", label: c.engineOverpay },
              ] as Array<{ id: SearchEnginePreference; label: string }>
            ).map((eng) => (
              <button
                key={eng.id}
                onClick={() => {
                  onChangeSearchEngine(eng.id);
                  if (currentEntry.type === "search") {
                    pushEntry({ type: "search", query: currentEntry.query, engine: eng.id });
                  }
                }}
                className={`rounded-full px-2 py-0.5 font-medium transition ${
                  searchEngine === eng.id
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {eng.label}
              </button>
            ))}
          </div>

          {currentEntry.type === "page" && !resolvedEmbed && (
            <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[10.5px]">
              <button
                onClick={() => setViewMode("reader")}
                className={`rounded-full px-2 py-0.5 font-medium transition ${
                  viewMode === "reader"
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {c.reader}
              </button>
              <button
                onClick={() => setViewMode("iframe")}
                className={`rounded-full px-2 py-0.5 font-medium transition ${
                  viewMode === "iframe"
                    ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                    : "text-[var(--text-secondary)]"
                }`}
              >
                {c.liveWeb}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Browser Viewport */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5">
        {/* CHROME-STYLE NEW TAB HOME PAGE */}
        {currentEntry.type === "home" && (
          <div className="animate-tab-enter mx-auto max-w-[460px] space-y-5 pt-5">
            <div className="text-center">
              <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--accent-gold-soft)] text-[var(--accent-gold)]">
                <Globe className="h-5 w-5" />
              </div>
              <h3 className="text-[18px] font-semibold text-[var(--text-primary)]">
                {c.startHeading}
              </h3>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                {c.startSub}
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleOmniSubmit(omniInput);
              }}
              className="flex items-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 py-1.5 shadow-sm"
            >
              <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
              <input
                type="text"
                value={omniInput}
                onChange={(e) => setOmniInput(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="min-w-0 flex-1 bg-transparent py-1 text-[13px] text-[var(--text-primary)] outline-none"
              />
              <button
                type="submit"
                className="rounded-full bg-[var(--btn-primary-bg)] px-3.5 py-1 text-[12px] font-semibold text-[var(--btn-primary-fg)]"
              >
                {c.searchBtn}
              </button>
            </form>

            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {c.bookmarksTitle}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_LAUNCH_TILES.map((tile) => (
                  <button
                    key={tile.label}
                    onClick={() => {
                      if (tile.kind === "search") {
                        onChangeSearchEngine(tile.engine);
                        pushEntry({ type: "search", query: tile.query, engine: tile.engine });
                      } else {
                        pushEntry({ type: "page", url: tile.url });
                      }
                    }}
                    className="flex items-center gap-2.5 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent-gold)]"
                  >
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white shadow-xs"
                      style={{ backgroundColor: tile.accent }}
                    >
                      {tile.label === "YouTube" ? (
                        <Youtube className="h-4 w-4" />
                      ) : (
                        <Globe className="h-4 w-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                        {tile.label}
                      </div>
                      <div className="truncate text-[10.5px] text-[var(--text-secondary)]">
                        {tile.desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* PRIVATE SEARCH RESULTS (with rich YouTube thumbnail cards!) */}
        {currentEntry.type === "search" && (
          <div className="animate-tab-enter space-y-3">
            {loading ? (
              <div className="flex h-52 flex-col items-center justify-center gap-2 text-[12.5px] text-[var(--text-secondary)]">
                <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent-gold)]" />
                <span>{c.searching}</span>
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-[12.5px] text-red-500">
                {error}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between text-[11.5px] text-[var(--text-secondary)]">
                  <span>
                    {c.resultsFor}{" "}
                    <strong className="text-[var(--text-primary)]">«{currentEntry.query}»</strong>
                  </span>
                  <span className="rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2 py-0.5 font-mono text-[10px] uppercase">
                    {searchEngineUsed}
                  </span>
                </div>

                {searchResults.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-5 text-center text-[12.5px] text-[var(--text-secondary)]">
                    {c.noResults}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {searchResults.map((item, idx) => {
                      const isEmbeddable = Boolean(resolvePlatformEmbed(item.url));
                      return (
                        <button
                          key={`${item.url}-${idx}`}
                          onClick={() => pushEntry({ type: "page", url: item.url })}
                          className="flex w-full items-start gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--accent-gold)]"
                        >
                          {item.thumbnail && (
                            <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-black">
                              <img
                                src={item.thumbnail}
                                alt={item.title}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover"
                              />
                              {item.duration && (
                                <span className="absolute right-1 bottom-1 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white">
                                  {item.duration}
                                </span>
                              )}
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate font-mono text-[10px] text-[var(--accent-gold)]">
                                {item.channel || new URL(item.url).hostname}
                              </span>
                              {isEmbeddable && (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-green-bg)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-green)]">
                                  <Play className="h-2.5 w-2.5" />
                                  {c.nativeEmbedBadge}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 line-clamp-2 text-[13px] font-semibold text-[var(--text-primary)]">
                              {item.title}
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                              {item.snippet}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* LEVEL 1: NATIVE SMART PLATFORM EMBED (YouTube No-Cookie, Vimeo, Figma, CodePen, Spotify, Maps...) */}
        {currentEntry.type === "page" && resolvedEmbed && (
          <div className="animate-tab-enter space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--accent-green-border)] bg-[var(--accent-green-bg)] px-3.5 py-2 text-[11.5px]">
              <div className="flex items-center gap-1.5 font-medium text-[var(--accent-green)]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{resolvedEmbed.label}</span>
              </div>
              <button
                onClick={() =>
                  onAskAiAboutPage(
                    locale === "ru"
                      ? `Давай обсудим это видео / материал (${resolvedEmbed.originalUrl}). Какие ключевые выводы по нему важны?`
                      : locale === "kz"
                        ? `Мына видео / материалды талқылайық (${resolvedEmbed.originalUrl}). Негізгі ойлары қандай?`
                        : `Let's discuss this video/resource (${resolvedEmbed.originalUrl}). What are the key takeaways?`
                  )
                }
                className="inline-flex items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-2.5 py-1 text-[11px] font-semibold text-[var(--btn-primary-fg)]"
              >
                <Sparkles className="h-3 w-3" />
                {c.askAiVideo}
              </button>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[var(--border-main)] bg-black shadow-sm">
              <iframe
                src={resolvedEmbed.embedUrl}
                title={resolvedEmbed.label}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowFullScreen
                referrerPolicy="no-referrer"
                className={
                  resolvedEmbed.aspect === "audio"
                    ? "h-[360px] w-full border-0"
                    : resolvedEmbed.aspect === "video"
                      ? "aspect-video w-full border-0"
                      : "h-[540px] w-full border-0 bg-white"
                }
              />
            </div>
          </div>
        )}

        {/* LEVEL 2 & 3: LIVE WEB FRAME OR RICH PRIVATE READER */}
        {currentEntry.type === "page" && !resolvedEmbed && (
          <div className="animate-tab-enter h-full">
            {viewMode === "iframe" && !preview?.iframeBlocked ? (
              <iframe
                src={currentEntry.url}
                title="ZPayAI Private Browser"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                referrerPolicy="no-referrer"
                className="h-full min-h-[540px] w-full rounded-2xl border border-[var(--border-main)] bg-white"
              />
            ) : loading ? (
              <div className="flex h-52 flex-col items-center justify-center gap-2 text-[12.5px] text-[var(--text-secondary)]">
                <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent-gold)]" />
                <span>{c.loading}</span>
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/10 p-4 text-[12.5px] text-red-500">
                <div>{error}</div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button
                    onClick={() => openPopout(currentEntry.url)}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--btn-primary-bg)] px-3 py-1 text-[11.5px] font-semibold text-[var(--btn-primary-fg)]"
                  >
                    <SquareArrowOutUpRight className="h-3 w-3" />
                    {c.popoutWindow}
                  </button>
                  <a
                    href={currentEntry.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline"
                  >
                    {c.openExternal} <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : preview ? (
              <div className="space-y-3">
                {viewMode === "iframe" && preview.iframeBlocked && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[11.5px] text-[var(--text-secondary)]">
                    <span>{c.iframeBlockedNote}</span>
                    <button
                      onClick={() => openPopout(preview.url)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-strong)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-primary)]"
                    >
                      <SquareArrowOutUpRight className="h-3 w-3" />
                      {c.popoutWindow}
                    </button>
                  </div>
                )}

                <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-card)] p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-main)] pb-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[13.5px] font-semibold text-[var(--text-primary)]">
                        {preview.title}
                      </div>
                      <div className="truncate font-mono text-[10.5px] text-[var(--text-muted)]">
                        {preview.url}
                      </div>
                    </div>
                    <button
                      onClick={() =>
                        onAskAiAboutPage(
                          locale === "ru"
                            ? `Кратко разбери эту страницу (${preview.url}):\n\n${preview.content.slice(0, 1400)}`
                            : locale === "kz"
                              ? `Мына бетті қысқаша талдап бер (${preview.url}):\n\n${preview.content.slice(0, 1400)}`
                              : `Summarize this page (${preview.url}):\n\n${preview.content.slice(0, 1400)}`
                        )
                      }
                      className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--accent-gold)] bg-[var(--accent-gold-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]"
                    >
                      <Sparkles className="h-3 w-3 text-[var(--accent-gold)]" />
                      {c.askAi}
                    </button>
                  </div>

                  {preview.heroImage && (
                    <div className="mb-3 overflow-hidden rounded-xl border border-[var(--border-main)]">
                      <img
                        src={preview.heroImage}
                        alt={preview.title}
                        referrerPolicy="no-referrer"
                        className="max-h-44 w-full object-cover"
                      />
                    </div>
                  )}

                  <MarkdownRenderer content={preview.content} />

                  {preview.links && preview.links.length > 0 && (
                    <div className="mt-4 border-t border-[var(--border-main)] pt-3">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-muted)]">
                        <Link2 className="h-3 w-3" />
                        {c.pageLinksTitle}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {preview.links.slice(0, 12).map((lnk, idx) => (
                          <button
                            key={`${lnk.url}-${idx}`}
                            onClick={() => pushEntry({ type: "page", url: lnk.url })}
                            className="max-w-full truncate rounded-full border border-[var(--border-main)] bg-[var(--bg-subtle)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)]"
                          >
                            {lnk.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
