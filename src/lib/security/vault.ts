/**
 * Client-side Zero-Knowledge Local Vault using WebCrypto PBKDF2 (120k iterations) + AES-256-GCM.
 * Passwords NEVER leave the browser and are NEVER sent to any server.
 */

const VAULT_META_KEY = "zpayai_vault_meta_v1";
const VAULT_CHATS_KEY = "zpayai_saved_chats_v1";
const VAULT_ENC_KEY = "zpayai_saved_chats_enc_v1";

interface VaultMeta {
  enabled: boolean;
  saltB64: string;
  verifierIvB64: string;
  verifierCtB64: string;
}

interface EncryptedBlob {
  ivB64: string;
  ctB64: string;
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(b64);
  const buffer = new ArrayBuffer(binary.length);
  const out = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(password: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 120_000, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

async function encryptString(key: CryptoKey, plaintext: string): Promise<EncryptedBlob> {
  const iv = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(12)));
  const encoded = new TextEncoder().encode(plaintext);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  return {
    ivB64: toBase64(iv),
    ctB64: toBase64(new Uint8Array(ct)),
  };
}

async function decryptString(key: CryptoKey, blob: EncryptedBlob): Promise<string> {
  const iv = fromBase64(blob.ivB64);
  const ct = fromBase64(blob.ctB64);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(plain);
}

export function isVaultPasswordEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VAULT_META_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as VaultMeta;
    return Boolean(parsed.enabled && parsed.saltB64 && parsed.verifierCtB64);
  } catch {
    return false;
  }
}

export async function setupVaultPassword(
  password: string,
  currentSavedChats: unknown[]
): Promise<CryptoKey> {
  const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
  const key = await deriveAesKey(password, salt);
  const verifier = await encryptString(key, "ZPAYAI_VAULT_OK_V1");
  const meta: VaultMeta = {
    enabled: true,
    saltB64: toBase64(salt),
    verifierIvB64: verifier.ivB64,
    verifierCtB64: verifier.ctB64,
  };
  localStorage.setItem(VAULT_META_KEY, JSON.stringify(meta));
  await saveChatsToStorage(currentSavedChats, key);
  localStorage.removeItem(VAULT_CHATS_KEY);
  return key;
}

export async function unlockVaultWithPassword(password: string): Promise<CryptoKey | null> {
  try {
    const raw = localStorage.getItem(VAULT_META_KEY);
    if (!raw) return null;
    const meta = JSON.parse(raw) as VaultMeta;
    const salt = fromBase64(meta.saltB64);
    const key = await deriveAesKey(password, salt);
    const check = await decryptString(key, {
      ivB64: meta.verifierIvB64,
      ctB64: meta.verifierCtB64,
    });
    return check === "ZPAYAI_VAULT_OK_V1" ? key : null;
  } catch {
    return null;
  }
}

export function disableVaultPassword(currentSavedChats: unknown[]): void {
  localStorage.removeItem(VAULT_META_KEY);
  localStorage.removeItem(VAULT_ENC_KEY);
  localStorage.setItem(VAULT_CHATS_KEY, JSON.stringify(currentSavedChats));
}

export async function saveChatsToStorage(
  chats: unknown[],
  vaultKey: CryptoKey | null
): Promise<void> {
  try {
    if (isVaultPasswordEnabled()) {
      if (!vaultKey) return;
      const enc = await encryptString(vaultKey, JSON.stringify(chats));
      localStorage.setItem(VAULT_ENC_KEY, JSON.stringify(enc));
      localStorage.removeItem(VAULT_CHATS_KEY);
    } else {
      localStorage.setItem(VAULT_CHATS_KEY, JSON.stringify(chats));
    }
  } catch {
    // Ignore quota errors
  }
}

export async function loadChatsFromStorage<T>(vaultKey: CryptoKey | null): Promise<T[]> {
  try {
    if (isVaultPasswordEnabled()) {
      if (!vaultKey) return [];
      const raw = localStorage.getItem(VAULT_ENC_KEY);
      if (!raw) return [];
      const blob = JSON.parse(raw) as EncryptedBlob;
      const plain = await decryptString(vaultKey, blob);
      const parsed = JSON.parse(plain);
      return Array.isArray(parsed) ? (parsed as T[]) : [];
    }
    const raw = localStorage.getItem(VAULT_CHATS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

export function clearAllLocalVaultData(): void {
  try {
    localStorage.removeItem(VAULT_META_KEY);
    localStorage.removeItem(VAULT_CHATS_KEY);
    localStorage.removeItem(VAULT_ENC_KEY);
  } catch {
    // ignore
  }
}
