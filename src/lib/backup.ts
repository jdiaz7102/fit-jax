import { normalizeData } from "./normalize";
import { preservePrivate, rawBackupIncludesPrivate, stripPrivate } from "./privacy";
import type { AppData } from "./types";

export interface BackupFile {
  app: "JaxFit" | "FIT JAX";
  format: 1;
  exportedAt: string;
  data: AppData;
  /** photo id → data URL (only when exported with photos) */
  photos?: Record<string, string>;
  /** When false, private Daily Life items (Self image) were left out of `data`. */
  includesPrivate?: boolean;
}

export function buildBackup(data: AppData, photos?: Record<string, string>, opts: { includePrivate?: boolean } = {}): BackupFile {
  const includePrivate = opts.includePrivate === true;
  const payload = includePrivate ? data : stripPrivate(data);
  return { app: "JaxFit", format: 1, exportedAt: new Date().toISOString(), data: payload, includesPrivate: includePrivate, ...(photos ? { photos } : {}) };
}

export function parseBackup(text: string, current?: AppData | null): { data: AppData; photos: Record<string, string>; includesPrivate: boolean } {
  let obj: unknown;
  try {
    obj = JSON.parse(text);
  } catch {
    throw new Error("That file isn't valid JSON.");
  }
  const b = obj as Partial<BackupFile>;
  if (!b || (b.app !== "JaxFit" && b.app !== "FIT JAX") || b.format !== 1 || !b.data) throw new Error("That file isn't a JaxFit backup.");
  const photos: Record<string, string> = {};
  if (b.photos && typeof b.photos === "object") {
    for (const [k, v] of Object.entries(b.photos)) if (typeof v === "string" && v.startsWith("data:image/")) photos[k] = v;
  }
  let data = normalizeData(b.data);
  const includesPrivate = rawBackupIncludesPrivate(obj);
  if (!includesPrivate && current) data = preservePrivate(data, current);
  return { data, photos, includesPrivate };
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
