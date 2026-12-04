import { createDefaultData } from "./defaults";
import { emptyDay } from "./completion";
import type { AppData, DayLog } from "./types";

function isObj(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === "object" && !Array.isArray(x);
}

/** Fill missing fields with defaults so older/partial data (or imports) never crash the UI. */
export function normalizeData(input: unknown): AppData {
  const def = createDefaultData();
  if (!isObj(input)) return def;
  const d = input as Partial<AppData>;
  const days: Record<string, DayLog> = {};
  if (isObj(d.days)) {
    for (const [k, v] of Object.entries(d.days)) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || !isObj(v)) continue;
      const base = emptyDay();
      const day = v as Partial<DayLog>;
      days[k] = {
        ...base,
        ...day,
        meals: { ...base.meals, ...(isObj(day.meals) ? day.meals : {}) },
        morning: isObj(day.morning) ? (day.morning as Record<string, boolean>) : {},
        supplements: isObj(day.supplements) ? (day.supplements as Record<string, boolean>) : {},
        goals: isObj(day.goals) ? (day.goals as Record<string, boolean>) : {},
        servings: Array.isArray(day.servings) ? day.servings.map(Boolean) : [],
        waterExtras: Array.isArray(day.waterExtras) ? day.waterExtras : [],
        notes: typeof day.notes === "string" ? day.notes : "",
      };
    }
  }
  const arr = <T,>(x: unknown, fb: T[]): T[] => (Array.isArray(x) ? (x as T[]) : fb);
  return {
    version: 1,
    settings: (() => {
      const st = { ...def.settings, ...(isObj(d.settings) ? d.settings : {}) };
      if (typeof st.peptideReminderTime !== "string" || !/^\d{2}:\d{2}$/.test(st.peptideReminderTime)) st.peptideReminderTime = def.settings.peptideReminderTime;
      return st;
    })(),
    morningHabits: arr(d.morningHabits, def.morningHabits),
    goalDefs: arr(d.goalDefs, def.goalDefs),
    supplements: arr(d.supplements, def.supplements),
    workouts: arr(d.workouts, def.workouts),
    reminders: arr(d.reminders, def.reminders),
    peptideCompounds: arr(d.peptideCompounds, def.peptideCompounds),
    peptideEntries: arr(d.peptideEntries, []),
    peptideReminderCompounds: arr<unknown>(d.peptideReminderCompounds, []).filter((x): x is string => typeof x === "string"),
    ...(typeof d.peptideReminderLastFired === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.peptideReminderLastFired)
      ? { peptideReminderLastFired: d.peptideReminderLastFired }
      : {}),
    scheduleRefs: arr(d.scheduleRefs, []),
    days,
    weights: isObj(d.weights) ? (d.weights as Record<string, number>) : {},
    measurements: isObj(d.measurements) ? (d.measurements as AppData["measurements"]) : {},
    photos: arr(d.photos, []),
  };
}
