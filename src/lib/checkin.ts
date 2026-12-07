import { addDays, weekStart } from "./dates";
import { monthKey } from "./measures";
import type { AppData, PhotoAngle, PhotoMeta } from "./types";

export const BODY_ANGLES: PhotoAngle[] = ["front", "side", "back", "other"];

/** Display label for a body photo: Front / Side / Back, or the typed label (default "Other"). */
export function photoLabel(p: PhotoMeta): string {
  if (p.angle === "other") return p.label?.trim() || "Other";
  return p.angle.charAt(0).toUpperCase() + p.angle.slice(1);
}

/** Body photos (everything except the scale readout) for the week containing `date`, oldest first. */
export function checkinBodyPhotos(data: AppData, date: string): PhotoMeta[] {
  const week = weekStart(date);
  return data.photos.filter((p) => p.date === week && p.angle !== "scale" && p.angle !== "monthly").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function checkinScalePhoto(data: AppData, date: string): PhotoMeta | undefined {
  const week = weekStart(date);
  return data.photos.find((p) => p.date === week && p.angle === "scale");
}

/** A stored photo date is a week start; true when that week overlaps the calendar month of `date`. */
function weekOverlapsMonth(week: string, month: string): boolean {
  for (let i = 0; i < 7; i++) if (addDays(week, i).startsWith(month)) return true;
  return false;
}

/** Body photos for every week that overlaps the calendar month of `date`, oldest first. Scale photos are excluded. */
export function monthBodyPhotos(data: AppData, date: string): PhotoMeta[] {
  const month = monthKey(date);
  return data.photos
    .filter((p) => p.angle !== "scale" && p.angle !== "monthly" && weekOverlapsMonth(p.date, month))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.date.localeCompare(b.date));
}

/** What the Monday check-in still needs. Complete = at least one body photo plus the scale photo. */
export function checkinMissing(data: AppData, date: string): string[] {
  const out: string[] = [];
  if (checkinBodyPhotos(data, date).length === 0) out.push("at least one body photo");
  if (!checkinScalePhoto(data, date)) out.push("scale photo");
  return out;
}

export function checkinComplete(data: AppData, date: string): boolean {
  return checkinMissing(data, date).length === 0;
}
