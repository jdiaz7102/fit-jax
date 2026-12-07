import { emptyDay } from "./completion";
import type { AppData, LifeItem } from "./types";

export function privateLifeIds(data: Pick<AppData, "lifeItems">): string[] {
  return data.lifeItems.filter((i) => i.private || i.id === "l-selfimage").map((i) => i.id);
}

/** Deep-enough clone used before stripping fields for an export. */
export function cloneData(data: AppData): AppData {
  return JSON.parse(JSON.stringify(data)) as AppData;
}

/**
 * Remove private Daily Life items (currently Self image) from a copy of the data:
 * the item itself (label/note) and per-day completion flags.
 * Morning Routine "Self-image" (m-selfimage / selfImageNote) is left as-is.
 */
export function stripPrivate(data: AppData): AppData {
  const out = cloneData(data);
  const ids = new Set(privateLifeIds(data));
  out.lifeItems = out.lifeItems.filter((i) => !ids.has(i.id));
  for (const day of Object.values(out.days)) {
    // The Daily Life Self image write-in belongs to the private l-selfimage item.
    delete day.selfImageText;
    if (!day.life) continue;
    for (const id of ids) delete day.life[id];
  }
  // Goal physique photo is private by default (lives in IndexedDB, not in this JSON).
  delete out.goalPhotoId;
  return out;
}

/** Copy private item definitions and per-day values from `current` onto `imported`. */
export function preservePrivate(imported: AppData, current: AppData | null): AppData {
  if (!current) return imported;
  const ids = new Set([...privateLifeIds(current), ...privateLifeIds(imported)]);
  if (!ids.size) return imported;
  const byId = new Map(imported.lifeItems.map((i) => [i.id, i]));
  for (const item of current.lifeItems.filter((i) => ids.has(i.id))) {
    const existing = byId.get(item.id);
    if (existing) {
      imported.lifeItems = imported.lifeItems.map((i) => (i.id === item.id ? ({ ...i, ...item } as LifeItem) : i));
    } else {
      const after = imported.lifeItems.findIndex((i) => i.id === "l-foot");
      const next = [...imported.lifeItems];
      next.splice(after === -1 ? next.length - 1 : after + 1, 0, { ...item });
      imported.lifeItems = next;
    }
  }
  for (const [date, day] of Object.entries(current.days)) {
    if (day.selfImageText) imported.days[date] = { ...(imported.days[date] ?? emptyDay()), selfImageText: day.selfImageText };
    if (!day.life) continue;
    let touched = false;
    const life = { ...(imported.days[date]?.life ?? {}) };
    for (const id of ids) {
      if (day.life[id] != null) {
        life[id] = day.life[id];
        touched = true;
      }
    }
    if (touched) {
      imported.days[date] = { ...(imported.days[date] ?? emptyDay()), life };
    }
  }
  if (current.goalPhotoId && !imported.goalPhotoId) imported.goalPhotoId = current.goalPhotoId;
  return imported;
}

export function rawBackupIncludesPrivate(raw: unknown): boolean {
  if (!raw || typeof raw !== "object") return false;
  const b = raw as { includesPrivate?: unknown; data?: { lifeItems?: unknown } };
  if (b.includesPrivate === true) return true;
  if (b.includesPrivate === false) return false;
  const items = b.data?.lifeItems;
  return Array.isArray(items) && items.some((i) => i && typeof i === "object" && ((i as LifeItem).private || (i as LifeItem).id === "l-selfimage"));
}
