"use client";

import { ArtifactFile } from "@/lib/artifacts/parser";
import { MediaInlinePart } from "@/lib/media/clientMedia";

export interface PersistedChatAttachment {
  id: string;
  name: string;
  kind: "text" | "image" | "video";
  content: string;
  sizeKb?: number;
  previewDataUrl?: string;
  mediaBadge?: string;
  mediaParts?: MediaInlinePart[];
  addedAt: number;
}

export interface PersistedChatAssets {
  chatId: string;
  updatedAt: number;
  studioFiles: ArtifactFile[];
  attachments: PersistedChatAttachment[];
}

const DB_NAME = "zpayai_chat_assets_v1";
const STORE_NAME = "chat_assets";
const DB_VERSION = 1;

function openAssetsDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: "chatId" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function loadChatAssets(chatId: string): Promise<PersistedChatAssets | null> {
  if (!chatId) return null;
  const db = await openAssetsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(chatId);
      req.onsuccess = () => {
        const res = req.result as PersistedChatAssets | undefined;
        resolve(res || null);
      };
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveChatAssets(assets: PersistedChatAssets): Promise<void> {
  if (!assets.chatId) return;
  const db = await openAssetsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      // Allow generous per-chat storage in IndexedDB (up to 60 attachments & 100 studio files)
      const bounded: PersistedChatAssets = {
        chatId: assets.chatId,
        updatedAt: Date.now(),
        studioFiles: assets.studioFiles.slice(0, 100),
        attachments: assets.attachments.slice(-60),
      };
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(bounded);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function deleteChatAssets(chatId: string): Promise<void> {
  if (!chatId) return;
  const db = await openAssetsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(chatId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearAllChatAssets(): Promise<void> {
  const db = await openAssetsDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}
