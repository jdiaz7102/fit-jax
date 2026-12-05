/** Progress-photo PIN: salted SHA-256 hash in its own localStorage key, never in backups. */

export const PHOTO_PIN_KEY = "fitjax:photo-pin:v1";
export const LOCKOUT_AFTER = 3;
export const LOCKOUT_MS = 30_000;
export const BACKGROUND_LOCK_MS = 60_000;
export const RESET_WAIT_MS = 60_000;

export interface PinRecord {
  salt: string;
  hash: string;
}

export interface PinStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function isFourDigitPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) throw new Error("Invalid salt");
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return out;
}

async function sha256Hex(data: BufferSource): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", data);
  return bytesToHex(new Uint8Array(buf));
}

/** Hash a 4-digit PIN with a random salt (or the provided hex salt when verifying). */
export async function hashPin(pin: string, saltHex?: string): Promise<PinRecord> {
  const salt = saltHex ? hexToBytes(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const pinBytes = new TextEncoder().encode(pin);
  const combined = new Uint8Array(salt.length + pinBytes.length);
  combined.set(salt);
  combined.set(pinBytes, salt.length);
  return { salt: bytesToHex(salt), hash: await sha256Hex(combined) };
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyPin(pin: string, record: PinRecord): Promise<boolean> {
  if (!isFourDigitPin(pin) || !record?.salt || !record?.hash) return false;
  try {
    const next = await hashPin(pin, record.salt);
    return timingSafeEqual(next.hash, record.hash);
  } catch {
    return false;
  }
}

function fallbackStore(): PinStore {
  const mem = new Map<string, string>();
  return {
    getItem: (k) => mem.get(k) ?? null,
    setItem: (k, v) => void mem.set(k, v),
    removeItem: (k) => void mem.delete(k),
  };
}

export function defaultPinStore(): PinStore {
  try {
    if (typeof localStorage !== "undefined") return localStorage;
  } catch {
    /* private mode or unavailable */
  }
  return fallbackStore();
}

export function readPinRecord(store: PinStore = defaultPinStore()): PinRecord | null {
  try {
    const raw = store.getItem(PHOTO_PIN_KEY);
    if (!raw) return null;
    const obj = JSON.parse(raw) as Partial<PinRecord>;
    if (typeof obj.salt !== "string" || typeof obj.hash !== "string" || !obj.salt || !obj.hash) return null;
    return { salt: obj.salt, hash: obj.hash };
  } catch {
    return null;
  }
}

export function writePinRecord(record: PinRecord, store: PinStore = defaultPinStore()): void {
  store.setItem(PHOTO_PIN_KEY, JSON.stringify({ salt: record.salt, hash: record.hash }));
}

export function clearPinRecord(store: PinStore = defaultPinStore()): void {
  store.removeItem(PHOTO_PIN_KEY);
}

export function hasPin(store: PinStore = defaultPinStore()): boolean {
  return readPinRecord(store) != null;
}

/** In-memory unlock / lockout session. Fresh on each page load. */
export class PinSession {
  unlocked = false;
  failures = 0;
  lockoutUntil = 0;
  hiddenAt: number | null = null;

  canAttempt(now = Date.now()): boolean {
    return now >= this.lockoutUntil;
  }

  lockoutRemaining(now = Date.now()): number {
    return Math.max(0, this.lockoutUntil - now);
  }

  succeed(): void {
    this.unlocked = true;
    this.failures = 0;
    this.lockoutUntil = 0;
    this.hiddenAt = null;
  }

  fail(now = Date.now()): void {
    this.unlocked = false;
    this.failures += 1;
    if (this.failures >= LOCKOUT_AFTER) {
      this.lockoutUntil = now + LOCKOUT_MS;
      this.failures = 0;
    }
  }

  lock(): void {
    this.unlocked = false;
    this.hiddenAt = null;
  }

  onHidden(now = Date.now()): void {
    if (this.unlocked) this.hiddenAt = now;
  }

  onVisible(now = Date.now()): void {
    if (this.hiddenAt != null && now - this.hiddenAt > BACKGROUND_LOCK_MS) this.lock();
    this.hiddenAt = null;
  }
}

export function forgotReadyAt(startedAt: number): number {
  return startedAt + RESET_WAIT_MS;
}

export function forgotRemaining(startedAt: number, now = Date.now()): number {
  return Math.max(0, forgotReadyAt(startedAt) - now);
}
