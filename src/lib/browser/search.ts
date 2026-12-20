import { parseSafePublicHttpsUrl } from "@/lib/security/guard";

export interface PrivateSearchResult {
  title: string;
  url: string;
  snippet: string;
  thumbnail?: string;
  channel?: string;
  duration?: string;
  source: "duckduckgo" | "youtube" | "wikipedia" | "overpay";
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function unwrapDuckDuckGoUrl(rawHref: string): string | null {
  try {
    const trimmed = rawHref.trim();
    if (trimmed.startsWith("//")) {
      const u = new URL(`https:${trimmed}`);
      const uddg = u.searchParams.get("uddg");
      if (uddg) return parseSafePublicHttpsUrl(uddg)?.toString() || null;
      return parseSafePublicHttpsUrl(u.toString())?.toString() || null;
    }
    if (trimmed.startsWith("/l/?")) {
      const u = new URL(`https://duckduckgo.com${trimmed}`);
      const uddg = u.searchParams.get("uddg");
      if (uddg) return parseSafePublicHttpsUrl(uddg)?.toString() || null;
    }
    return parseSafePublicHttpsUrl(trimmed)?.toString() || null;
  } catch {
    return null;
  }
}

/**
 * Direct public YouTube search parser (server-side, zero cookies/tracking):
 * Extracts real playable videoIds, titles, thumbnails, channels, and durations from YouTube's public search page.
 */
export async function searchYouTubeDirect(query: string): Promise<PrivateSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7500);
  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en`,
      {
        method: "GET",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9",
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();

    const marker = "var ytInitialData = ";
    const startIdx = html.indexOf(marker);
    if (startIdx < 0) return [];
    const jsonStart = startIdx + marker.length;
    const endIdx = html.indexOf(";</script>", jsonStart);
    if (endIdx < 0) return [];

    const rawJson = html.slice(jsonStart, endIdx);
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;

    const results: PrivateSearchResult[] = [];
    const seenIds = new Set<string>();

    // Walk JSON safely to collect real videoRenderer objects
    const walk = (node: unknown, depth = 0) => {
      if (!node || typeof node !== "object" || depth > 14 || results.length >= 10) return;
      if (Array.isArray(node)) {
        for (const item of node) {
          walk(item, depth + 1);
          if (results.length >= 10) break;
        }
        return;
      }
      const obj = node as Record<string, unknown>;
      if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
        const vr = obj.videoRenderer as Record<string, unknown>;
        const videoId = typeof vr.videoId === "string" ? vr.videoId : "";
        if (/^[A-Za-z0-9_-]{8,15}$/.test(videoId) && !seenIds.has(videoId)) {
          seenIds.add(videoId);
          const titleRuns = (vr.title as { runs?: Array<{ text?: string }> })?.runs;
          const title = titleRuns?.map((r) => r.text || "").join("").trim() || `YouTube Video (${videoId})`;
          const ownerRuns = (vr.ownerText as { runs?: Array<{ text?: string }> })?.runs;
          const channel = ownerRuns?.map((r) => r.text || "").join("").trim() || "";
          const duration =
            (vr.lengthText as { simpleText?: string })?.simpleText || "";
          const views =
            (vr.shortViewCountText as { simpleText?: string })?.simpleText || "";
          const thumbList = (vr.thumbnail as { thumbnails?: Array<{ url?: string }> })?.thumbnails;
          const rawThumb = thumbList?.[thumbList.length - 1]?.url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
          const thumbnail = parseSafePublicHttpsUrl(rawThumb)?.toString();

          results.push({
            title,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            snippet: [channel, views, duration].filter(Boolean).join(" · ") || "YouTube Video",
            thumbnail,
            channel,
            duration,
            source: "youtube",
          });
        }
        return;
      }

      for (const val of Object.values(obj)) {
        walk(val, depth + 1);
        if (results.length >= 10) break;
      }
    };

    walk(parsed);
    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function searchDuckDuckGo(
  query: string,
  sourceTag: "duckduckgo" | "youtube" = "duckduckgo"
): Promise<PrivateSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; ZPayAI-PrivateSearch/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const html = await res.text();

    const results: PrivateSearchResult[] = [];
    const blockRegex =
      /<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<a[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/a>|<div[^>]*class="result__snippet"[^>]*>([\s\S]*?)<\/div>)?/gi;

    let match: RegExpExecArray | null;
    while ((match = blockRegex.exec(html)) !== null && results.length < 10) {
      const safeUrl = unwrapDuckDuckGoUrl(match[1]);
      if (!safeUrl) continue;
      if (sourceTag === "youtube" && !/youtube\.com\/(watch|shorts)|youtu\.be\//i.test(safeUrl)) {
        continue;
      }
      const title = decodeHtmlEntities(match[2] || "");
      const snippet = decodeHtmlEntities(match[3] || match[4] || "");
      if (!title) continue;
      results.push({
        title,
        url: safeUrl,
        snippet: snippet || new URL(safeUrl).hostname,
        source: sourceTag,
      });
    }
    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function searchWikipedia(query: string, lang: string): Promise<PrivateSearchResult[]> {
  const wikiLang = lang === "ru" ? "ru" : lang === "kz" ? "kk" : "en";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    const endpoint = `https://${wikiLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=8&format=json&utf8=1`;
    const res = await fetch(endpoint, {
      headers: {
        "User-Agent": "ZPayAI-PrivateBrowser/1.0 (https://buildz.cash)",
        Accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: { search?: Array<{ title: string; snippet: string }> };
    };
    const items = data.query?.search || [];
    return items.map((item) => ({
      title: item.title,
      url: `https://${wikiLang}.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, "_"))}`,
      snippet: decodeHtmlEntities(item.snippet || ""),
      source: "wikipedia",
    }));
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function searchOverpayShop(query: string): Promise<PrivateSearchResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(`https://overpay.com/listings.md?q=${encodeURIComponent(query)}`, {
      headers: {
        Accept: "text/markdown, text/plain",
        "User-Agent": "ZPayAI-PrivateBrowser/1.0",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const md = await res.text();
    const lines = md.split(/\r?\n/);
    const results: PrivateSearchResult[] = [];

    for (const line of lines) {
      const m = line.match(/\[([^\]]+)\]\((https:\/\/overpay\.com\/[^\)]+)\)/);
      if (m && results.length < 10) {
        const safeUrl = parseSafePublicHttpsUrl(m[2])?.toString();
        if (!safeUrl) continue;
        results.push({
          title: m[1].trim(),
          url: safeUrl,
          snippet: line.replace(/\[([^\]]+)\]\([^\)]+\)/g, "$1").replace(/^[\s\-*]+/, "").trim(),
          source: "overpay",
        });
      }
    }
    return results;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

export async function runPrivateWebSearch(
  query: string,
  engine: string,
  lang = "en"
): Promise<{ engine: string; results: PrivateSearchResult[] }> {
  let results: PrivateSearchResult[] = [];
  let resolvedEngine = engine;

  if (engine === "overpay") {
    results = await searchOverpayShop(query);
  } else if (engine === "wikipedia") {
    results = await searchWikipedia(query, lang);
  } else if (engine === "youtube") {
    results = await searchYouTubeDirect(query);
    if (results.length === 0) {
      results = await searchDuckDuckGo(`site:youtube.com/watch ${query}`, "youtube");
    }
  } else {
    results = await searchDuckDuckGo(query, "duckduckgo");
    if (results.length === 0) {
      results = await searchWikipedia(query, lang);
      if (results.length > 0) resolvedEngine = "wikipedia";
    }
  }

  return { engine: resolvedEngine, results };
}

export interface PrivateImageResult {
  title: string;
  imageUrl: string;
  fullUrl: string;
  source: string;
}

const PHOTO_RU_KZ_TO_EN: Array<[RegExp, string]> = [
  [/тюльпан\w*|қызғалдақ\w*/i, "tulips flowers"],
  [/роз[аыуе]?\b|раушан\w*/i, "roses flowers"],
  [/цвет\w*|гүл\w*/i, "beautiful flowers"],
  [/кот\w*|кошк\w*|мысық\w*/i, "cute cat"],
  [/собак\w*|щен\w*|ит\b/i, "dog portrait"],
  [/алмат\w*/i, "Almaty Kazakhstan mountains"],
  [/астан\w*/i, "Astana Kazakhstan skyline"],
  [/казахстан\w*|қазақстан\w*/i, "Kazakhstan landscape"],
  [/гор[аыу]?\b|тау\w*/i, "scenic mountains"],
  [/море|океан|теңіз/i, "ocean beach sunset"],
  [/космос|галактик\w*|планет\w*/i, "space galaxy nebula"],
  [/закат\w*|күн бату/i, "golden sunset sky"],
  [/машин\w*|автомоб\w*|спорткар/i, "sports car"],
  [/природ\w*|табиғат/i, "nature landscape"],
  [/лес\w*|орман/i, "green forest"],
  [/кофе|coffee/i, "latte coffee cup"],
];

function extractPhotoKeywords(rawPrompt: string): { original: string; english: string } {
  const cleaned = rawPrompt
    .replace(/https?:\/\/\S+/g, " ")
    .replace(
      /\b(отправь|покажи|пришли|скинь|найди|выдай|пожалуйста|мне|просто|фотографи[юияй]|фото|фотк[уи]|картинк[уи]|изображени[ея]|красивы[хе]|красивую|красивый|красивое|сурет\w*|жібер\w*|көрсет\w*|send|show|find|give|me|some|nice|beautiful|pretty|photo|photos|picture|pictures|image|images|of|a|an|the)\b/gi,
      " "
    )
    .replace(/[«»"'`?!.,;:()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 70);

  let english = cleaned;
  for (const [rx, en] of PHOTO_RU_KZ_TO_EN) {
    if (rx.test(rawPrompt)) {
      english = en;
      break;
    }
  }
  return { original: cleaned || rawPrompt.slice(0, 50), english: english || cleaned || "flowers" };
}

async function searchOpenverseImages(query: string): Promise<PrivateImageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=6`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ZPayAI/1.0 (https://zpay-ai.vercel.app)" },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{ title?: string; url?: string; thumbnail?: string; source?: string }>;
    };
    const items: PrivateImageResult[] = [];
    for (const r of data.results || []) {
      const full = parseSafePublicHttpsUrl(r.url || "")?.toString();
      const thumb = parseSafePublicHttpsUrl(r.thumbnail || r.url || "")?.toString();
      if (!full || !thumb) continue;
      if (/\.svg(\?|$)/i.test(full)) continue;
      items.push({
        title: String(r.title || query).slice(0, 80),
        imageUrl: thumb,
        fullUrl: full,
        source: r.source || "openverse",
      });
      if (items.length >= 4) break;
    }
    return items;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

async function searchWikimediaImages(query: string): Promise<PrivateImageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=6&gsrsearch=${encodeURIComponent(`${query} filetype:bitmap`)}&prop=imageinfo&iiprop=url|mime&iiurlwidth=900`;
    const res = await fetch(url, {
      headers: { "User-Agent": "ZPayAI/1.0 (https://zpay-ai.vercel.app)" },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { title?: string; imageinfo?: Array<{ url?: string; thumburl?: string; mime?: string }> }
        >;
      };
    };
    const items: PrivateImageResult[] = [];
    for (const page of Object.values(data.query?.pages || {})) {
      const info = page.imageinfo?.[0];
      if (!info || !/^image\/(jpeg|png|webp)/i.test(info.mime || "")) continue;
      const thumb = parseSafePublicHttpsUrl(info.thumburl || info.url || "")?.toString();
      const full = parseSafePublicHttpsUrl(info.url || "")?.toString();
      if (!thumb || !full) continue;
      items.push({
        title: String(page.title || query)
          .replace(/^File:/i, "")
          .replace(/\.[^.]+$/, "")
          .replace(/_/g, " ")
          .slice(0, 80),
        imageUrl: thumb,
        fullUrl: full,
        source: "wikimedia",
      });
      if (items.length >= 4) break;
    }
    return items;
  } catch {
    clearTimeout(timer);
    return [];
  }
}

/**
 * Finds 3-4 real HD CC-licensed photos privately (no tracking, no API key needed)
 * via Openverse + Wikimedia Commons so ZPayAI can display crisp photo galleries inline in chat!
 */
export async function searchPrivateImages(rawPrompt: string): Promise<PrivateImageResult[]> {
  const { original, english } = extractPhotoKeywords(rawPrompt);
  const [ovRes, wmRes] = await Promise.all([
    searchOpenverseImages(english),
    searchWikimediaImages(original),
  ]);
  const merged: PrivateImageResult[] = [];
  const seen = new Set<string>();
  for (const item of [...ovRes, ...wmRes]) {
    if (seen.has(item.fullUrl)) continue;
    seen.add(item.fullUrl);
    merged.push(item);
    if (merged.length >= 4) break;
  }
  if (merged.length === 0 && english !== original) {
    return searchWikimediaImages(english);
  }
  return merged;
}
