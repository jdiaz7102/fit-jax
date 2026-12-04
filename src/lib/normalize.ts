import { createDefaultData, DATA_REV, LIFE_ITEMS, MORNING_HABITS, RETIRED_MORNING_IDS } from "./defaults";
import { emptyDay } from "./completion";
import type { AppData, DayLog, Habit, LifeItem, PeptideGroup, Workout } from "./types";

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
      if (typeof st.nightPeptideReminderTime !== "string" || !/^\d{2}:\d{2}$/.test(st.nightPeptideReminderTime)) st.nightPeptideReminderTime = def.settings.nightPeptideReminderTime;
      if (!Number.isInteger(st.weighInWeekday) || st.weighInWeekday < 0 || st.weighInWeekday > 6) st.weighInWeekday = def.settings.weighInWeekday;
      if (st.measurementMode !== "daily" && st.measurementMode !== "weekly") st.measurementMode = def.settings.measurementMode;
      st.runDays = Array.isArray(st.runDays) ? [...new Set(st.runDays.filter((x) => Number.isInteger(x) && x >= 0 && x <= 6))].sort() : def.settings.runDays;
      if (!Number.isInteger(st.runWeeklyMin) || st.runWeeklyMin < 1 || st.runWeeklyMin > 7) st.runWeeklyMin = def.settings.runWeeklyMin;
      if (!Number.isInteger(st.laserDay) || st.laserDay < 1 || st.laserDay > 28) st.laserDay = def.settings.laserDay;
      st.laserReminderEnabled = st.laserReminderEnabled === true;
      if (typeof st.laserReminderTime !== "string" || !/^\d{2}:\d{2}$/.test(st.laserReminderTime)) st.laserReminderTime = def.settings.laserReminderTime;
      st.customMeasurements = Array.isArray(st.customMeasurements) ? st.customMeasurements.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
      return st;
    })(),
    morningHabits: migrateMorning(d),
    goalDefs: arr(d.goalDefs, def.goalDefs),
    supplements: arr(d.supplements, def.supplements),
    workouts: migrateWorkouts(d, def.workouts),
    reminders: arr(d.reminders, def.reminders),
    peptideCompounds: arr(d.peptideCompounds, def.peptideCompounds),
    peptideEntries: arr(d.peptideEntries, []),
    peptideGroups: (() => {
      const names = arr<unknown>(d.peptideCompounds, def.peptideCompounds).filter((x): x is string => typeof x === "string");
      const src = isObj(d.peptideGroups) ? (d.peptideGroups as Record<string, unknown>) : {};
      // Every existing peptide defaults to the Morning group.
      return Object.fromEntries(names.map((n) => [n, (src[n] === "night" ? "night" : "morning") as PeptideGroup]));
    })(),
    bodyFat: isObj(d.bodyFat) ? (Object.fromEntries(Object.entries(d.bodyFat).filter(([k, v]) => /^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && v > 0)) as Record<string, number>) : {},
    lifeItems: migrateLife(d),
    laserDone: isObj(d.laserDone) ? (Object.fromEntries(Object.entries(d.laserDone).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))) as Record<string, string>) : {},
    ...(typeof d.laserReminderLastFired === "string" ? { laserReminderLastFired: d.laserReminderLastFired } : {}),
    rev: DATA_REV,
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

/**
 * Morning Routine migration (rev 1 → 2): the routine becomes Breakfast / Self-image / Peptides.
 * Retired items (weigh-in, coffee, creatine, amino acids, morning supplements) are kept but set
 * inactive, so saved checks stay in storage/exports and simply stop showing or counting.
 */
function migrateMorning(d: Partial<AppData>): Habit[] {
  const list = Array.isArray(d.morningHabits) ? (d.morningHabits as Habit[]).filter((h) => h && typeof h.id === "string") : null;
  if (!list) return MORNING_HABITS.map((h) => ({ ...h }));
  if ((d.rev ?? 1) >= DATA_REV) return list;
  const kept = list.map((h) => (RETIRED_MORNING_IDS.includes(h.id) ? { ...h, active: false } : h));
  const first = MORNING_HABITS.map((m) => {
    const existing = kept.find((h) => h.id === m.id);
    return existing ? { ...existing, active: true } : { ...m };
  });
  return [...first, ...kept.filter((h) => !MORNING_HABITS.some((m) => m.id === h.id))];
}

/** Rev 3: add Day 6 (w6) to stored workouts if missing; edited workouts are left exactly as they are. */
function migrateWorkouts(d: Partial<AppData>, defaults: Workout[]): Workout[] {
  if (!Array.isArray(d.workouts)) return defaults;
  const list = d.workouts as Workout[];
  if ((d.rev ?? 1) >= 3 || list.some((w) => w && w.id === "w6")) return list;
  const w6 = defaults.find((w) => w.id === "w6")!;
  const pos = Math.max(0, ...list.map((w) => (typeof w?.position === "number" ? w.position : 0))) + 1;
  return [...list, { ...w6, position: Math.max(6, pos) }];
}

/** Old default subtitle for Neck hump; migrate only when a stored note still equals this exact string. */
const OLD_NECK_NOTE = "Lie back with a basketball under your neck.";

/** Daily Life items: keep the stored list (labels/active edits), add any default item that is missing, in default order.
 * Drop retired "Posture cue" (l-posture). Update the Neck hump note if it is still the old default. */
function migrateLife(d: Partial<AppData>): LifeItem[] {
  const stored = Array.isArray(d.lifeItems)
    ? (d.lifeItems as LifeItem[]).filter((i) => i && typeof i.id === "string" && typeof i.label === "string" && i.id !== "l-posture")
    : [];
  const byId = new Map(stored.map((i) => [i.id, i]));
  const out: LifeItem[] = LIFE_ITEMS.map((def) => {
    const existing = byId.get(def.id);
    const merged: LifeItem = { ...def, ...(existing ?? {}) };
    if (def.id === "l-neck" && existing?.note === OLD_NECK_NOTE) merged.note = def.note;
    return merged;
  });
  return [...out, ...stored.filter((i) => !LIFE_ITEMS.some((x) => x.id === i.id))];
}
