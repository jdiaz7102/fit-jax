/**
 * FIT JAX storage layer — local-first.
 *
 * All app data lives on this device:
 *   - structured data (calendar, days, workouts, settings, logs) → localStorage, one JSON document
 *   - progress photos (binary)                                    → IndexedDB object store
 *
 * Everything goes through the `StorageAdapter` interface, so a synced backend
 * (e.g. Supabase with RLS) can be added later by writing another adapter
 * without touching UI code.
 */
import type { AppData } from "./types";

export interface StorageAdapter {
  readonly kind: string;
  loadData(): Promise<AppData | null>;
  saveData(data: AppData): Promise<void>;
  putPhoto(id: string, blob: Blob): Promise<void>;
  getPhoto(id: string): Promise<Blob | null>;
  deletePhoto(id: string): Promise<void>;
  clearAll(): Promise<void>;
}

export const DATA_KEY = "fitjax:data:v1";
const DB_NAME = "fitjax";
const PHOTO_STORE = "photos";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const t = db.transaction(PHOTO_STORE, mode);
    const req = fn(t.objectStore(PHOTO_STORE));
    let result: T | undefined;
    if (req) req.onsuccess = () => (result = req.result);
    t.oncomplete = () => {
      db.close();
      resolve(result);
    };
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export class LocalDeviceAdapter implements StorageAdapter {
  readonly kind = "device";

  async loadData(): Promise<AppData | null> {
    const raw = window.localStorage.getItem(DATA_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AppData;
    } catch {
      return null;
    }
  }

  async saveData(data: AppData): Promise<void> {
    window.localStorage.setItem(DATA_KEY, JSON.stringify(data));
  }

  async putPhoto(id: string, blob: Blob) {
    await tx("readwrite", (s) => s.put(blob, id));
  }

  async getPhoto(id: string): Promise<Blob | null> {
    const r = await tx<Blob>("readonly", (s) => s.get(id));
    return r ?? null;
  }

  async deletePhoto(id: string) {
    await tx("readwrite", (s) => s.delete(id));
  }

  async clearAll() {
    window.localStorage.removeItem(DATA_KEY);
    await tx("readwrite", (s) => s.clear());
  }
}

/** In-memory adapter for tests / environments without browser storage. */
export class MemoryAdapter implements StorageAdapter {
  readonly kind = "memory";
  data: AppData | null = null;
  photos = new Map<string, Blob>();
  async loadData() {
    return this.data ? structuredClone(this.data) : null;
  }
  async saveData(d: AppData) {
    this.data = structuredClone(d);
  }
  async putPhoto(id: string, b: Blob) {
    this.photos.set(id, b);
  }
  async getPhoto(id: string) {
    return this.photos.get(id) ?? null;
  }
  async deletePhoto(id: string) {
    this.photos.delete(id);
  }
  async clearAll() {
    this.data = null;
    this.photos.clear();
  }
}

let adapter: StorageAdapter | null = null;
export function getAdapter(): StorageAdapter {
  if (!adapter) adapter = typeof window !== "undefined" ? new LocalDeviceAdapter() : new MemoryAdapter();
  return adapter;
}
export function setAdapter(a: StorageAdapter) {
  adapter = a;
}

/** Ask the browser to keep our storage (reduces eviction risk on iOS/Safari). */
export async function requestPersistence(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {}
  return false;
}
