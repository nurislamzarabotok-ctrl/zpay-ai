import { parseSafePublicHttpsUrl } from "@/lib/security/guard";

export interface ResolvedPlatformEmbed {
  platform:
    | "youtube"
    | "vimeo"
    | "spotify"
    | "soundcloud"
    | "codepen"
    | "codesandbox"
    | "figma"
    | "loom"
    | "miro"
    | "maps";
  label: string;
  embedUrl: string;
  originalUrl: string;
  privacyNote: string;
  aspect?: "video" | "full" | "audio";
}

/**
 * Resolves popular platform URLs into their official, privacy-friendly embedded player/widget URLs
 * so media, design files, sandboxes, and maps run natively inside ZPayAI's Right Pane.
 */
export function resolvePlatformEmbed(rawUrl: string): ResolvedPlatformEmbed | null {
  const parsed = parseSafePublicHttpsUrl(rawUrl);
  if (!parsed) return null;

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const pathname = parsed.pathname;

  // 1. YouTube (watch, shorts, embed, live, youtu.be) -> Privacy-enhanced youtube-nocookie.com
  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "music.youtube.com" ||
    host === "youtu.be" ||
    host === "youtube-nocookie.com"
  ) {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = pathname.replace(/^\//, "").split("/")[0] || "";
    } else if (pathname === "/watch") {
      videoId = parsed.searchParams.get("v") || "";
    } else if (/^\/(shorts|embed|live)\/([A-Za-z0-9_-]{6,15})/.test(pathname)) {
      const m = pathname.match(/^\/(shorts|embed|live)\/([A-Za-z0-9_-]{6,15})/);
      videoId = m?.[2] || "";
    }

    if (/^[A-Za-z0-9_-]{6,15}$/.test(videoId)) {
      return {
        platform: "youtube",
        label: "YouTube (No-Cookie)",
        embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
        originalUrl: parsed.toString(),
        privacyNote: "youtube-nocookie.com · Zero tracking cookies",
        aspect: "video",
      };
    }
  }

  // 2. Vimeo -> player.vimeo.com with dnt=1
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const m = pathname.match(/\/(?:video\/)?(\d{5,15})/);
    if (m?.[1]) {
      return {
        platform: "vimeo",
        label: "Vimeo (DNT)",
        embedUrl: `https://player.vimeo.com/video/${m[1]}?dnt=1`,
        originalUrl: parsed.toString(),
        privacyNote: "Vimeo DNT=1 · Private player",
        aspect: "video",
      };
    }
  }

  // 3. Spotify (track, album, playlist, episode)
  if (host === "open.spotify.com") {
    const m = pathname.match(/^\/(track|album|playlist|episode|show)\/([A-Za-z0-9]+)/);
    if (m) {
      return {
        platform: "spotify",
        label: "Spotify Embed",
        embedUrl: `https://open.spotify.com/embed/${m[1]}/${m[2]}`,
        originalUrl: parsed.toString(),
        privacyNote: "Official Spotify player",
        aspect: "audio",
      };
    }
  }

  // 4. SoundCloud
  if (host === "soundcloud.com" && pathname.split("/").filter(Boolean).length >= 2) {
    return {
      platform: "soundcloud",
      label: "SoundCloud Player",
      embedUrl: `https://w.soundcloud.com/player/?url=${encodeURIComponent(
        parsed.toString()
      )}&color=%23c9972b&auto_play=false&show_teaser=false`,
      originalUrl: parsed.toString(),
      privacyNote: "Official SoundCloud player",
      aspect: "audio",
    };
  }

  // 5. CodePen
  if (host === "codepen.io") {
    const m = pathname.match(/^\/([^/]+)\/(?:pen|details|full)\/([A-Za-z0-9]+)/);
    if (m) {
      return {
        platform: "codepen",
        label: "CodePen Live",
        embedUrl: `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`,
        originalUrl: parsed.toString(),
        privacyNote: "Interactive CodePen sandbox",
        aspect: "full",
      };
    }
  }

  // 6. CodeSandbox
  if (host === "codesandbox.io") {
    const m = pathname.match(/^\/(?:s|p\/sandbox)\/([A-Za-z0-9_-]+)/);
    if (m) {
      return {
        platform: "codesandbox",
        label: "CodeSandbox",
        embedUrl: `https://codesandbox.io/embed/${m[1]}?view=preview`,
        originalUrl: parsed.toString(),
        privacyNote: "Interactive CodeSandbox",
        aspect: "full",
      };
    }
  }

  // 7. Figma
  if (host === "figma.com" && /^\/(file|design|proto|board)\//.test(pathname)) {
    return {
      platform: "figma",
      label: "Figma Live Canvas",
      embedUrl: `https://www.figma.com/embed?embed_host=zpayai&url=${encodeURIComponent(
        parsed.toString()
      )}`,
      originalUrl: parsed.toString(),
      privacyNote: "Interactive Figma embed",
      aspect: "full",
    };
  }

  // 8. Loom
  if (host === "loom.com") {
    const m = pathname.match(/^\/(?:share|embed)\/([A-Za-z0-9]+)/);
    if (m) {
      return {
        platform: "loom",
        label: "Loom Video",
        embedUrl: `https://www.loom.com/embed/${m[1]}`,
        originalUrl: parsed.toString(),
        privacyNote: "Official Loom player",
        aspect: "video",
      };
    }
  }

  // 9. Miro
  if (host === "miro.com") {
    const m = pathname.match(/^\/app\/board\/([^/]+)/);
    if (m) {
      return {
        platform: "miro",
        label: "Miro Board",
        embedUrl: `https://miro.com/app/live-embed/${m[1]}/`,
        originalUrl: parsed.toString(),
        privacyNote: "Interactive Miro board",
        aspect: "full",
      };
    }
  }

  // 10. OpenStreetMap
  if (host === "openstreetmap.org") {
    return {
      platform: "maps",
      label: "OpenStreetMap",
      embedUrl: `https://www.openstreetmap.org/export/embed.html`,
      originalUrl: parsed.toString(),
      privacyNote: "OpenStreetMap · Privacy-friendly maps",
      aspect: "full",
    };
  }

  return null;
}
