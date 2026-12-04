import { hydrationGoalMet, servingCount, waterGoal, waterOz } from "./completion";
import type { AppData, DayLog, TrackerDef } from "./types";

export const HYDRATION_TRACKER_ID = "t-water-hydration";

export function isHydrationTracker(def: TrackerDef): boolean {
  return def.id === HYDRATION_TRACKER_ID || (def.kind === "count" && def.label === "Water");
}

export function trackerValue(def: TrackerDef, day: DayLog | undefined, data?: AppData): number | boolean {
  if (data && isHydrationTracker(def)) {
    const oz = data.settings.servingOz || 10;
    return Math.round(waterOz(day, oz) / oz);
  }
  const v = day?.trackers?.[def.id];
  if (def.kind === "check") return v === true;
  return typeof v === "number" && v > 0 ? v : 0;
}

export function trackerDone(def: TrackerDef, day: DayLog | undefined, data?: AppData): boolean {
  if (data && isHydrationTracker(def)) return hydrationGoalMet(data, day);
  const v = trackerValue(def, day, data);
  if (def.kind === "check") return v === true;
  if (def.target == null || def.target <= 0) return false;
  return typeof v === "number" && v >= def.target;
}

export function trackerTarget(def: TrackerDef, day: DayLog | undefined, data?: AppData): number | null {
  if (data && isHydrationTracker(def)) return servingCount(waterGoal(data, day), data.settings.servingOz);
  return def.target;
}

export function trackerPct(def: TrackerDef, day: DayLog | undefined, data?: AppData): number {
  if (def.kind === "check") return trackerDone(def, day, data) ? 100 : 0;
  const target = trackerTarget(def, day, data);
  if (target == null || target <= 0) return 0;
  const v = trackerValue(def, day, data);
  const n = typeof v === "number" ? v : 0;
  return Math.max(0, Math.min(100, Math.round((n / target) * 100)));
}

export function activeTrackers(list: TrackerDef[]): TrackerDef[] {
  return list.filter((t) => t.active);
}

export function trackersProgress(list: TrackerDef[], day: DayLog | undefined, data?: AppData) {
  const items = activeTrackers(list);
  const done = items.filter((t) => trackerDone(t, day, data)).length;
  return { done, total: items.length };
}
