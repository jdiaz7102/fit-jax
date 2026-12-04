import { normalizeData } from "./normalize";
import type { AppData } from "./types";

export interface BackupFile {
  app: "FIT JAX";
  format: 1;
  exportedAt: string;
  data: AppData;
  /** photo id → data URL (only when exported with photos) */
  photos?: Record<string, string>;
}

export function buildBackup(data: AppData, photos?: Record<string, string>): BackupFile {
  return { app: "FIT JAX", format: 1, exportedAt: new Date().toISOString(), data, ...(photos ? { photos } : {}) };
}

export function parseBackup(text: string): { data: AppData; photos: Record<string, string> } {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const b = obj as Partial<BackupFile>;
  if (!b || b.app !== "FIT JAX" || b.format !== 1 || !b.data) throw new Error("That file isn't a FIT JAX backup.");
  const photos: Record<string, string> = {};
  if (b.photos && typeof b.photos === "object") {
    for (const [k, v] of Object.entries(b.photos)) if (typeof v === "string" && v.startsWith("data:image/")) photos[k] = v;
  }
  return { data: normalizeData(b.data), photos };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(url: string): Promise<Blob> {
  const res = await fetch(url);
  return res.blob();
}
