"use client";

export interface MediaInlinePart {
  mimeType: string;
  dataBase64: string;
  label?: string;
}

export interface PreparedClientMedia {
  kind: "image" | "video";
  mediaParts: MediaInlinePart[];
  previewDataUrl: string;
  summaryBadge: string;
  durationSec?: number;
}

function formatTs(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, "0")}`;
}

function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read media file."));
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      const idx = dataUrl.indexOf(",");
      resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not decode image."));
    img.src = url;
  });
}

/**
 * Compresses an uploaded image in browser RAM to <= 1280px JPEG so Gemini 3.5 Vision
 * analyzes it fast and cleanly well under Vercel's 4.5 MB payload cap.
 */
async function prepareImageFile(file: File): Promise<PreparedClientMedia> {
  const objUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(objUrl);
    const maxDim = 1280;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D unavailable.");
    ctx.drawImage(img, 0, 0, w, h);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
    const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);

    return {
      kind: "image",
      mediaParts: [
        {
          mimeType: "image/jpeg",
          dataBase64: base64,
          label: `Image: ${file.name} (${w}x${h})`,
        },
      ],
      previewDataUrl: dataUrl,
      summaryBadge: `Photo · ${w}×${h}`,
    };
  } finally {
    URL.revokeObjectURL(objUrl);
  }
}

function seekVideo(video: HTMLVideoElement, timeSec: number): Promise<void> {
  return new Promise((resolve) => {
    const clamped = Math.max(0, Math.min(timeSec, Math.max(0, (video.duration || 1) - 0.05)));
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      video.removeEventListener("seeked", finish);
      resolve();
    };
    video.addEventListener("seeked", finish, { once: true });
    video.currentTime = clamped;
    window.setTimeout(finish, 1800);
  });
}

/**
 * Prepares an uploaded video strictly in browser RAM:
 * - Videos <= 2.6 MB: sent whole (video + audio track!) directly to Gemini 3.5 multimodal.
 * - Larger videos (up to 150 MB): extracts 8 crisp timestamped HD keyframes via HTML5 canvas (~500 KB total).
 */
async function prepareVideoFile(file: File): Promise<PreparedClientMedia> {
  const objUrl = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = objUrl;

  try {
    await new Promise<void>((resolve, reject) => {
      const onLoaded = () => resolve();
      const onErr = () => reject(new Error("Could not decode this video format in browser."));
      video.addEventListener("loadeddata", onLoaded, { once: true });
      video.addEventListener("error", onErr, { once: true });
      window.setTimeout(() => resolve(), 5000);
    });

    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 360;

    // Helper to capture current frame at maxDim
    const captureFrame = (maxDim: number, quality = 0.78): string => {
      const scale = Math.min(1, maxDim / Math.max(vw, vh));
      const cw = Math.max(1, Math.round(vw * scale));
      const ch = Math.max(1, Math.round(vh * scale));
      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext("2d");
      if (!ctx) return "";
      ctx.drawImage(video, 0, 0, cw, ch);
      return canvas.toDataURL("image/jpeg", quality);
    };

    await seekVideo(video, Math.min(0.4, duration * 0.1));
    const previewDataUrl = captureFrame(480, 0.75);

    // Small video (<= 2.6 MB): send native video+audio directly to Gemini 3.5!
    const supportedDirectMime = /^(video\/mp4|video\/webm|video\/quicktime)$/i.test(file.type);
    if (file.size <= 2.6 * 1024 * 1024 && supportedDirectMime) {
      const rawBase64 = await fileToBase64(file);
      return {
        kind: "video",
        mediaParts: [
          {
            mimeType: file.type.toLowerCase(),
            dataBase64: rawBase64,
            label: `Video (${formatTs(duration)}, ${vw}x${vh}, with audio): ${file.name}`,
          },
        ],
        previewDataUrl,
        summaryBadge: `Video+Audio · ${formatTs(duration)}`,
        durationSec: duration,
      };
    }

    // Larger video: extract 8 evenly spaced keyframes with exact timestamps!
    const frameCount = duration < 6 ? 5 : 8;
    const mediaParts: MediaInlinePart[] = [];
    for (let i = 0; i < frameCount; i++) {
      const ratio = i / Math.max(1, frameCount - 1);
      const tSec = Math.min(duration - 0.08, Math.max(0.05, ratio * duration));
      await seekVideo(video, tSec);
      const frameUrl = captureFrame(768, 0.76);
      if (frameUrl) {
        mediaParts.push({
          mimeType: "image/jpeg",
          dataBase64: frameUrl.slice(frameUrl.indexOf(",") + 1),
          label: `Video frame ${i + 1}/${frameCount} at ${formatTs(tSec)} of ${formatTs(duration)} (${file.name})`,
        });
      }
    }

    if (mediaParts.length === 0) {
      throw new Error("Could not extract frames from this video.");
    }

    return {
      kind: "video",
      mediaParts,
      previewDataUrl: previewDataUrl || `data:image/jpeg;base64,${mediaParts[0].dataBase64}`,
      summaryBadge: `Video · ${mediaParts.length} frames (${formatTs(duration)})`,
      durationSec: duration,
    };
  } finally {
    video.src = "";
    URL.revokeObjectURL(objUrl);
  }
}

export async function prepareUploadedMedia(file: File): Promise<PreparedClientMedia> {
  if (file.type.startsWith("video/") || /\.(mp4|webm|mov|m4v)$/i.test(file.name)) {
    return prepareVideoFile(file);
  }
  return prepareImageFile(file);
}
