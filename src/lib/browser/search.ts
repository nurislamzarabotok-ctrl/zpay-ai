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

const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r",
  с: "s", т: "t", у: "u", ф: "f", х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch",
  ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  ә: "a", ғ: "g", қ: "q", ң: "n", ө: "o", ұ: "u", ү: "u", һ: "h", і: "i",
};

function transliterateCyrillic(input: string): string {
  return input
    .split("")
    .map((ch) => {
      const lower = ch.toLowerCase();
      if (lower in CYRILLIC_TO_LATIN) {
        const mapped = CYRILLIC_TO_LATIN[lower];
        return ch !== lower && mapped ? mapped[0].toUpperCase() + mapped.slice(1) : mapped;
      }
      return ch;
    })
    .join("");
}

export function extractPhotoKeywords(rawPrompt: string): {
  original: string;
  english: string;
  latin: string;
  hasCyrillic: boolean;
} {
  const cleaned = rawPrompt
    .replace(/https?:\/\/\S+/g, " ")
    .replace(
      /(?:^|\s)(отправь|отправьте|покажи|покажите|пришли|пришлите|скинь|скиньте|найди|найдите|выдай|нарисуй|нарисуйте|сгенерируй|сгенерируйте|создай|создайте|сделай|пожалуйста|мне|просто|пару|несколько|хочу|увидеть|можешь|как|выглядит|выглядят|фотографи[юияй]|фото|фотк[уи]|фотку|фоток|картинк[уи]|изображени[ея]|красивы[хе]|красивую|красивый|красивое|реальны[хе]|из|интернета|сурет\w*|жібер\w*|көрсет\w*|тауып|бер|сал|жаса|send|show|find|give|get|me|some|few|real|nice|beautiful|pretty|generate|create|draw|paint|photo|photos|picture|pictures|image|images|pic|pics|from|internet|web|what|does|look|like|of|a|an|the|muéstrame|fotos|imágenes|zeig|mir|bilder|montre|des|fotoğraf|göster|给我看|图片|照片)(?=\s|$|[.,!?])/gi,
      " "
    )
    .replace(/[«»"'`?!.,;:()]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  let english = cleaned;
  for (const [rx, en] of PHOTO_RU_KZ_TO_EN) {
    if (rx.test(rawPrompt) && cleaned.split(/\s+/).length <= 2) {
      english = en;
      break;
    }
  }
  const original = cleaned || rawPrompt.slice(0, 60);
  const hasCyrillic = /[а-яёәғқңөұүһі]/i.test(original);
  const latin =
    english !== cleaned
      ? english
      : hasCyrillic
        ? transliterateCyrillic(original)
        : original;
  return {
    original,
    english: english || original || "flowers",
    latin: latin || original || "flowers",
    hasCyrillic,
  };
}

/**
 * Live DuckDuckGo Image Search (zero cookies, zero tracking, 100+ real HD results for ANY topic/language!).
 * Uses DDG's public i.js image index with fast Bing/DDG thumbnail CDN URLs + full source links.
 */
async function searchDuckDuckGoImages(query: string): Promise<PrivateImageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const tokenRes = await fetch(
      `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "en-US,en;q=0.9,ru;q=0.8",
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    if (!tokenRes.ok) return [];
    const html = await tokenRes.text();
    const vqd =
      html.match(/vqd=["']?([0-9a-zA-Z_-]+)["']?/)?.[1] ||
      html.match(/vqd=([0-9-]+)/)?.[1] ||
      "";
    if (!vqd) return [];

    const imgRes = await fetch(
      `https://duckduckgo.com/i.js?l=wt-wt&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(
        vqd
      )}&f=,,,&p=1`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          Referer: "https://duckduckgo.com/",
          Accept: "application/json",
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    if (!imgRes.ok) return [];
    const data = (await imgRes.json()) as {
      results?: Array<{
        title?: string;
        image?: string;
        thumbnail?: string;
        url?: string;
        width?: number;
        height?: number;
      }>;
    };

    const items: PrivateImageResult[] = [];
    for (const r of data.results || []) {
      const thumb = parseSafePublicHttpsUrl(r.thumbnail || r.image || "")?.toString();
      const full = parseSafePublicHttpsUrl(r.image || r.url || r.thumbnail || "")?.toString();
      if (!thumb || !full) continue;
      if (/\.svg(\?|$)|favicon|sprite|placeholder/i.test(full)) continue;
      if ((r.width && r.width < 180) || (r.height && r.height < 140)) continue;

      items.push({
        title: String(r.title || query).replace(/\s+/g, " ").trim().slice(0, 80),
        imageUrl: thumb,
        fullUrl: full,
        source: "duckduckgo",
      });
      if (items.length >= 6) break;
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchWikipediaImages(
  query: string,
  lang: "ru" | "en" | "kk"
): Promise<PrivateImageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrsearch=${encodeURIComponent(
      query
    )}&gsrlimit=6&prop=pageimages|info&inprop=url&pithumbsize=900`;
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
          {
            index?: number;
            title?: string;
            fullurl?: string;
            thumbnail?: { source?: string };
          }
        >;
      };
    };
    const pages = Object.values(data.query?.pages || {}).sort(
      (a, b) => (a.index ?? 99) - (b.index ?? 99)
    );
    const items: PrivateImageResult[] = [];
    for (const page of pages) {
      const thumb = parseSafePublicHttpsUrl(page.thumbnail?.source || "")?.toString();
      if (!thumb) continue;
      if (/\.svg(\.png)?(\?|$)|flag_of_|coat_of_arms|map_of_|logo/i.test(thumb)) continue;
      const pageUrl = parseSafePublicHttpsUrl(page.fullurl || thumb)?.toString() || thumb;
      items.push({
        title: String(page.title || query).slice(0, 80),
        imageUrl: thumb,
        fullUrl: pageUrl,
        source: `wikipedia-${lang}`,
      });
      if (items.length >= 4) break;
    }
    return items;
  } catch {
    clearTimeout(timer);
    return [];
  }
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
 * Live Bing Image Search (works reliably from cloud/Vercel IPs with 30+ real HD photos for ANY topic/language!).
 * Extracts both fast Bing CDN thumbnails (tse*.mm.bing.net) and full HD murl links.
 */
async function searchBingImages(query: string): Promise<PrivateImageResult[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await fetch(
      `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`,
      {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
          "Accept-Language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7",
        },
        cache: "no-store",
        signal: controller.signal,
      }
    );
    if (!res.ok) return [];
    const html = await res.text();
    const items: PrivateImageResult[] = [];
    const seen = new Set<string>();

    // Bing embeds JSON metadata inside m="{&quot;murl&quot;:&quot;...&quot;,&quot;turl&quot;:&quot;...&quot;,&quot;t&quot;:&quot;...&quot;}"
    const metaBlocks = [...html.matchAll(/class="iusc"[^>]*?\sm="([^"]+)"/g)];
    for (const match of metaBlocks) {
      const unescaped = match[1]
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, "&")
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">");
      try {
        const parsed = JSON.parse(unescaped) as { murl?: string; turl?: string; t?: string };
        const full = parseSafePublicHttpsUrl(parsed.murl || "")?.toString();
        const thumb = parseSafePublicHttpsUrl(parsed.turl || parsed.murl || "")?.toString();
        if (!full || !thumb) continue;
        if (/\.svg(\?|$)|favicon|sprite|placeholder/i.test(full)) continue;
        if (seen.has(full) || seen.has(thumb)) continue;
        seen.add(full);
        seen.add(thumb);
        items.push({
          title: String(parsed.t || query).replace(/\s+/g, " ").trim().slice(0, 80),
          imageUrl: thumb,
          fullUrl: full,
          source: "bing-images",
        });
        if (items.length >= 6) break;
      } catch {
        // ignore malformed block
      }
    }

    // Fallback regex extraction if class="iusc" order changed
    if (items.length === 0) {
      const murls = [...html.matchAll(/murl&quot;:&quot;(https:\/\/[^&]+?)&quot;/g)].map((m) => m[1]);
      for (const raw of murls) {
        const full = parseSafePublicHttpsUrl(raw)?.toString();
        if (!full || /\.svg(\?|$)|favicon/i.test(full) || seen.has(full)) continue;
        seen.add(full);
        items.push({
          title: query.slice(0, 80),
          imageUrl: full,
          fullUrl: full,
          source: "bing-images",
        });
        if (items.length >= 6) break;
      }
    }
    return items;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Finds 4 real HD photos privately (no tracking, no API key needed) for ANY topic in ANY language
 * via Bing Images (cloud-IP reliable, 30+ HD results!) + DuckDuckGo + Wikipedia + Wikimedia + Openverse!
 */
export async function searchPrivateImages(rawPrompt: string): Promise<PrivateImageResult[]> {
  const { original, english, latin, hasCyrillic } = extractPhotoKeywords(rawPrompt);
  const wikiLang: "ru" | "en" | "kk" = /[әғқңөұүһі]/i.test(original)
    ? "kk"
    : hasCyrillic
      ? "ru"
      : "en";

  const [bingRes, ddgRes, wikiRes, ovRes, wmRes] = await Promise.all([
    searchBingImages(original),
    searchDuckDuckGoImages(original),
    searchWikipediaImages(original, wikiLang),
    searchOpenverseImages(latin),
    searchWikimediaImages(latin),
  ]);

  const ordered =
    bingRes.length >= 2
      ? [...bingRes, ...ddgRes, ...wikiRes, ...wmRes, ...ovRes]
      : ddgRes.length >= 2
        ? [...ddgRes, ...bingRes, ...wikiRes, ...wmRes, ...ovRes]
        : hasCyrillic && english === original
          ? [...bingRes, ...ddgRes, ...wikiRes, ...wmRes, ...ovRes]
          : [...bingRes, ...ddgRes, ...ovRes, ...wikiRes, ...wmRes];

  const merged: PrivateImageResult[] = [];
  const seen = new Set<string>();
  for (const item of ordered) {
    if (seen.has(item.imageUrl) || seen.has(item.fullUrl)) continue;
    seen.add(item.imageUrl);
    seen.add(item.fullUrl);
    merged.push(item);
    if (merged.length >= 4) break;
  }

  if (merged.length === 0) {
    const shortTopic = original.split(/\s+/).slice(0, 2).join(" ");
    const [bingShort, fallbackEn] = await Promise.all([
      searchBingImages(shortTopic || latin),
      searchWikipediaImages(latin, "en"),
    ]);
    for (const item of [...bingShort, ...fallbackEn]) {
      if (seen.has(item.imageUrl)) continue;
      seen.add(item.imageUrl);
      merged.push(item);
      if (merged.length >= 4) break;
    }
  }
  return merged;
}
