import { createDefaultData, DATA_REV, LEMON_WATER_LABEL, DEFAULT_SUPPLEMENTS, HYDRATION_TIMES, LIFE_ITEMS, MORNING_HABITS, RETIRED_MORNING_IDS } from "./defaults";
import { emptyDay } from "./completion";
import { isHydrationTracker } from "./trackers";
import { isDateKey } from "./dates";
import type { AppData, CustomMeasureDef, DayLog, GoalDef, Habit, LifeItem, MeasureEntry, PeptideGroup, Reminder, Supplement, TrackerDef, WordOfWeek, Workout } from "./types";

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
      const rec: DayLog = {
        ...base,
        ...day,
        meals: { ...base.meals, ...(isObj(day.meals) ? day.meals : {}) },
        morning: isObj(day.morning) ? (day.morning as Record<string, boolean>) : {},
        supplements: isObj(day.supplements) ? (day.supplements as Record<string, boolean>) : {},
        goals: isObj(day.goals) ? (day.goals as Record<string, boolean>) : {},
        servings: Array.isArray(day.servings) ? day.servings.map(Boolean) : [],
        waterExtras: Array.isArray(day.waterExtras) ? day.waterExtras : [],
        notes: typeof day.notes === "string" ? day.notes : "",
        schedule: isObj(day.schedule) ? (day.schedule as Record<string, boolean>) : {},
        additional: isObj(day.additional) ? (day.additional as DayLog["additional"]) : {},
      };
      if (typeof day.winningNote === "string") rec.winningNote = day.winningNote;
      else delete rec.winningNote;
      // Rev 28: move a single winningNote into winningNotes[0] without deleting the old field.
      if (Array.isArray(day.winningNotes)) rec.winningNotes = day.winningNotes.filter((x): x is string => typeof x === "string");
      if ((!rec.winningNotes || rec.winningNotes.length === 0) && typeof rec.winningNote === "string") rec.winningNotes = [rec.winningNote];
      if (rec.winningNotes && rec.winningNotes.length === 0) delete rec.winningNotes;
      // Rev 28: Gym item split into gymDone / runDone; legacy l-gym check maps to gymDone.
      if (typeof day.gymDone === "boolean") rec.gymDone = day.gymDone;
      if (typeof day.runDone === "boolean") rec.runDone = day.runDone;
      if (rec.gymDone == null && day.life && day.life["l-gym"]) rec.gymDone = true;
      if (rec.runDone == null && day.run) rec.runDone = true;
      delete (rec as DayLog & { runningNote?: string }).runningNote;
      days[k] = rec;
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
      // Rev 14: the monthly laser facial reminder is retired.
      st.laserReminderEnabled = false;
      if (typeof st.laserReminderTime !== "string" || !/^\d{2}:\d{2}$/.test(st.laserReminderTime)) st.laserReminderTime = def.settings.laserReminderTime;
      if (st.measureWeightUnit !== "lb" && st.measureWeightUnit !== "kg") st.measureWeightUnit = def.settings.measureWeightUnit;
      if (st.measureLengthUnit !== "in" && st.measureLengthUnit !== "cm") st.measureLengthUnit = def.settings.measureLengthUnit;
      if (typeof st.weightGoalLowLb !== "number" || !(st.weightGoalLowLb > 0)) st.weightGoalLowLb = def.settings.weightGoalLowLb;
      if (typeof st.weightGoalHighLb !== "number" || !(st.weightGoalHighLb > 0)) st.weightGoalHighLb = def.settings.weightGoalHighLb;
      if (st.weightGoalLowLb > st.weightGoalHighLb) {
        const a = st.weightGoalLowLb;
        st.weightGoalLowLb = st.weightGoalHighLb;
        st.weightGoalHighLb = a;
      }
      if (st.servingOz === 8) st.servingOz = 10;
      if (typeof st.resetStart !== "string" || !isDateKey(st.resetStart)) st.resetStart = def.settings.resetStart;
      st.customMeasurements = Array.isArray(st.customMeasurements) ? st.customMeasurements.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
      return st;
    })(),
    morningHabits: migrateMorning(d),
    goalDefs: migrateGoalDefs(d, def.goalDefs),
    supplements: migrateSupplements(d),
    workouts: migrateWorkouts(d, def.workouts),
    reminders: migrateHydrationReminders(arr(d.reminders, def.reminders), d.rev ?? 1),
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
    trackers: migrateTrackers(d),
    measureEntries: migrateMeasureEntries(d),
    customMeasureDefs: migrateCustomMeasureDefs(d),
    ...(typeof d.goalPhotoId === "string" && d.goalPhotoId ? { goalPhotoId: d.goalPhotoId } : {}),
    laserDone: isObj(d.laserDone) ? (Object.fromEntries(Object.entries(d.laserDone).filter(([k, v]) => /^\d{4}-\d{2}$/.test(k) && typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v))) as Record<string, string>) : {},
    ...(typeof d.laserReminderLastFired === "string" ? { laserReminderLastFired: d.laserReminderLastFired } : {}),
    rev: DATA_REV,
    peptideReminderCompounds: arr<unknown>(d.peptideReminderCompounds, []).filter((x): x is string => typeof x === "string"),
    ...(typeof d.peptideReminderLastFired === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.peptideReminderLastFired)
      ? { peptideReminderLastFired: d.peptideReminderLastFired }
      : {}),
    ...(typeof d.peptideReminderLastFiredNight === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.peptideReminderLastFiredNight)
      ? { peptideReminderLastFiredNight: d.peptideReminderLastFiredNight }
      : {}),
    wordOfWeek: migrateWordOfWeek(d),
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
const OLD_BREAKFAST_LABEL = "Protein cake or breakfast";

function migrateMorning(d: Partial<AppData>): Habit[] {
  const list = Array.isArray(d.morningHabits) ? (d.morningHabits as Habit[]).filter((h) => h && typeof h.id === "string") : null;
  if (!list) return MORNING_HABITS.map((h) => ({ ...h }));
  let kept = list.map((h) => ({ ...h }));
  // Rev < 2: retire old morning items (coffee, weigh-in, etc.) but keep them in storage, inactive.
  if ((d.rev ?? 1) < 2) {
    kept = kept.map((h) => (RETIRED_MORNING_IDS.includes(h.id) ? { ...h, active: false } : h));
  }
  kept = kept.map((h) => (h.id === "m-breakfast" && h.label === OLD_BREAKFAST_LABEL ? { ...h, label: "Breakfast" } : h));
  const byId = new Map(kept.map((h) => [h.id, h]));
  // Canonical order for the built-in items: Self-image, Breakfast, Weights, Peptides.
  // Check-offs are stored by id, so reordering is safe; user label/active/note edits are kept.
  const core = MORNING_HABITS.map((m) => {
    const existing = byId.get(m.id);
    if (!existing) return { ...m };
    const merged: Habit = { ...m, ...existing, id: m.id };
    if (m.id === "m-breakfast" && existing.label === OLD_BREAKFAST_LABEL) merged.label = "Breakfast";
    if (m.note && !existing.note) merged.note = m.note;
    if ((d.rev ?? 1) < 2 && !RETIRED_MORNING_IDS.includes(m.id)) merged.active = existing.active !== false;
    return merged;
  });
  const extras = kept.filter((h) => !MORNING_HABITS.some((m) => m.id === h.id));
  return [...core, ...extras];
}

/** Rev 3: add Day 6 (w6) to stored workouts if missing; edited workouts are left exactly as they are. */
function stripPickleballExercise(list: Workout[]): Workout[] {
  return list.map((w) => {
    if (!w || w.id !== "w3" || !Array.isArray(w.exercises)) return w;
    const exercises = w.exercises.filter((e) => e && e.id !== "w3-pickleball");
    return exercises.length === w.exercises.length ? w : { ...w, exercises };
  });
}

/**
 * Rev 17: the stock workout plan moves to 3×8 on rep-based lifts and 6–8 exercises per day.
 * Only stock exercises (same id, section, sets and reps as the rev 16 defaults) are touched:
 * unedited ones are updated or trimmed, anything Jax edited or added herself is kept as is.
 * Logged sets are keyed by exercise id in days[], so history and weights are never rewritten.
 */
const REV16_STOCK: Record<string, [id: string, section: string, sets: number, reps: string][]> = {
  w1: [
    ["w1-warm", "warmup", 1, "10+ min"],
    ["w1-hipthrust", "main", 4, "10–12"],
    ["w1-bss", "main", 3, "10 each leg"],
    ["w1-legpress", "main", 4, "12"],
    ["w1-lunges", "main", 3, "20 steps"],
    ["w1-legext", "main", 3, "15"],
    ["w1-kickback", "main", 3, "15 each leg"],
    ["w1-abductor", "main", 3, "20"],
    ["w1-hkr", "core", 3, "15"],
    ["w1-revcrunch", "core", 3, "15"],
    ["w1-deadbug", "core", 3, "20"],
    ["w1-finish", "finish", 1, "10+ min"],
  ],
  w2: [
    ["w2-warm", "warmup", 1, "10+ min"],
    ["w2-latpd", "main", 4, "10"],
    ["w2-seatedrow", "main", 4, "12"],
    ["w2-dbrow", "main", 3, "10"],
    ["w2-reardelt", "main", 3, "15"],
    ["w2-facepull", "main", 3, "15"],
    ["w2-sapd", "main", 3, "15"],
    ["w2-dbpress", "main", 3, "10"],
    ["w2-latraise", "main", 3, "15"],
    ["w2-pallof", "core", 3, "12 each side"],
    ["w2-woodchop", "core", 3, "15 each side"],
    ["w2-sideplank", "core", 3, "30 sec each side"],
    ["w2-finish", "finish", 1, "1+ mile"],
  ],
  w3: [
    ["w3-incline", "cardio", 1, "1+ mile"],
    ["w3-run", "cardio", 1, "1+ mile"],
    ["w3-ski", "cardio", 1, "15+ min"],
    ["w3-hlr", "core", 3, "15"],
    ["w3-cablecrunch", "core", 3, "15"],
    ["w3-twist", "core", 3, "20"],
    ["w3-plank", "core", 3, "60 sec"],
    ["w3-vacuum", "core", 3, "20 sec"],
    ["w3-stretch", "finish", 1, "Finish"],
  ],
  w4: [
    ["w4-warm", "warmup", 1, "10+ min"],
    ["w4-rdl", "main", 4, "10"],
    ["w4-hipthrust", "main", 4, "8"],
    ["w4-hamcurl", "main", 4, "12"],
    ["w4-stepup", "main", 3, "12 each leg"],
    ["w4-lunges", "main", 3, "20 steps"],
    ["w4-cableabd", "main", 3, "15"],
    ["w4-bridge", "main", 3, "20"],
    ["w4-calf", "main", 3, "20"],
    ["w4-hkr", "core", 3, "15"],
    ["w4-finish", "finish", 1, "1+ mile"],
  ],
  w5: [
    ["w5-warm", "warmup", 1, "10+ min"],
    ["w5-incline", "main", 3, "12"],
    ["w5-fly", "main", 3, "12"],
    ["w5-dbpress", "main", 3, "10"],
    ["w5-latraise", "main", 3, "15"],
    ["w5-cablelat", "main", 3, "15"],
    ["w5-leanaway", "main", 2, "15"],
    ["w5-pushdown", "main", 3, "15"],
    ["w5-ohext", "main", 3, "12"],
    ["w5-curl", "main", 3, "12"],
    ["w5-cablecrunch", "core", 3, "15"],
    ["w5-pallof", "core", 3, "12"],
    ["w5-taps", "core", 3, "20"],
    ["w5-finish", "finish", 1, "15+ min"],
  ],
  w6: [
    ["w6-warm", "warmup", 1, "10 min"],
    ["w6-sledpush", "main", 5, "40 ft"],
    ["w6-tire", "main", 4, "6"],
    ["w6-farmer", "main", 4, "60 ft"],
    ["w6-sandbag", "main", 4, "10 ft / 8 reps"],
    ["w6-sleddrag", "main", 3, "60 ft"],
    ["w6-deadlift", "main", 4, "6"],
    ["w6-ropes", "main", 4, "30 sec"],
    ["w6-suitcase", "core", 3, "40 ft each side"],
    ["w6-plank", "core", 3, "60 sec"],
    ["w6-finish", "finish", 1, "10 min"],
  ],
};

function migrateWorkoutPlan17(list: Workout[], defaults: Workout[]): Workout[] {
  return list.map((w) => {
    const stock = w && REV16_STOCK[w.id];
    const def = defaults.find((x) => x.id === w?.id);
    if (!stock || !def || !Array.isArray(w.exercises)) return w;
    const exercises: Workout["exercises"] = [];
    for (const e of w.exercises) {
      const old = e && stock.find((s) => s[0] === e.id);
      if (!old) {
        exercises.push(e);
        continue;
      }
      const nu = def.exercises.find((x) => x.id === e.id);
      const unedited = e.section === old[1] && e.sets === old[2] && e.reps === old[3];
      if (!nu) {
        // Trimmed from the stock plan: drop it only if it is still the untouched stock item.
        if (!unedited) exercises.push(e);
        continue;
      }
      exercises.push({
        ...e,
        sets: e.sets === old[2] ? nu.sets : e.sets,
        reps: e.reps === old[3] ? nu.reps : e.reps,
      });
    }
    return { ...w, exercises };
  });
}

function migrateWorkouts(d: Partial<AppData>, defaults: Workout[]): Workout[] {
  if (!Array.isArray(d.workouts)) return stripPickleballExercise(defaults);
  const list = d.workouts as Workout[];
  const plan = (l: Workout[]) => ((d.rev ?? 1) < 17 ? migrateWorkoutPlan17(l, defaults) : l);
  if ((d.rev ?? 1) >= 3 || list.some((w) => w && w.id === "w6")) return plan(stripPickleballExercise(list));
  const w6 = defaults.find((w) => w.id === "w6")!;
  const pos = Math.max(0, ...list.map((w) => (typeof w?.position === "number" ? w.position : 0))) + 1;
  return plan(stripPickleballExercise([...list, { ...w6, position: Math.max(6, pos) }]));
}

/** Old default subtitle for the neck stretch item; migrate only when a stored note still equals this exact string. */
const OLD_NECK_NOTE = "Lie back with a basketball under your neck.";
/** Old default Daily Life label for l-neck; migrate only when a stored label still equals this exact string. */
const OLD_NECK_LABELS = ["Neck hump", "Neck stretch", "Neck exercises"];
/** Prior default Daily Life labels for l-quiet; migrate only when a stored label still equals one of these exactly. */
const OLD_QUIET_LABELS = [
  "15 minutes of quiet time",
  `${20} minutes of quiet time`,
  "Quiet time (30 min) with the red light mask, at night",
  "Quiet time (30 min) with the red light mask, on the couch or wherever you like",
  "Quiet time (30 min) with the red light mask, on the couch or wherever you like: everything off, phone on Do Not Disturb or off",
  "Quiet time (30 min) with the red light mask",
  "Thirty minutes of quiet time / red light mask",
];
const OLD_DICT_LABEL = "Learn 1 new dictionary word";
const OLD_DICT_NOTE = "4 new words a week (Mon–Thu).";
const OLD_BOOK_LABEL = "Read 1 chapter of a physical book";
const OLD_PAYDAY_LABELS = ["Trading profits payday", "Trading profits payday check", "Payday check"];
const OLD_PAYDAY_DAYS = [5];

/** Daily Life items: keep the stored list (labels/active edits), add any default item that is missing, in default order.
 * Drop retired Posture cue (l-posture), l-posture-aware, standalone Running (l-running), Monday check-in (l-checkin), Cook or meal prep (l-cook), and the monthly Laser facial item (l-laser).
 * Update the l-neck note if it is still the old default.
 * Rename a stored neck label to "Neck work" when it still equals a prior default. */
const RETIRED_LASER_IDS = new Set(["l-laser"]);
const RETIRED_LASER_LABELS = new Set(["Laser facial", "Laser facial (monthly)"]);

function isRetiredMonthlyLaser(i: { id: string; label: string }): boolean {
  return RETIRED_LASER_IDS.has(i.id) || RETIRED_LASER_LABELS.has(i.label);
}

function migrateLife(d: Partial<AppData>): LifeItem[] {
  const stored = Array.isArray(d.lifeItems)
    ? (d.lifeItems as LifeItem[]).filter((i) => i && typeof i.id === "string" && typeof i.label === "string" && i.id !== "l-posture" && i.id !== "l-posture-aware" && i.id !== "l-running" && i.id !== "l-checkin" && i.id !== "l-cook" && i.id !== "l-pray-others" && i.id !== "l-redlight" && i.id !== "l-wealth" && !isRetiredMonthlyLaser(i))
    : [];
  const byId = new Map(stored.map((i) => [i.id, i]));
  const out: LifeItem[] = LIFE_ITEMS.map((def) => {
    const existing = byId.get(def.id);
    const merged: LifeItem = { ...def, ...(existing ?? {}) };
    // Rev 6: weekday applicability + 90 Day Reset flag come from the default unless the stored item has a valid one.
    if (def.days) merged.days = validDays(existing?.days) ?? [...def.days];
    else if (existing && !validDays(existing.days)) delete merged.days;
    // Rev 8: Day trading drops Friday when the stored days are still the old Mon-Fri default.
    if (def.id === "l-trading" && sameDays(validDays(existing?.days), OLD_TRADING_DAYS)) merged.days = [...def.days!];
    // Rev 10: Breakup Lounge work becomes daily when the stored days are still the old Mon-Fri default.
    if (def.id === "l-bul" && sameDays(validDays(existing?.days), OLD_TRADING_DAYS)) delete merged.days;
    if (def.reset) merged.reset = true;
    else delete merged.reset;
    if (def.group) merged.group = def.group;
    else delete merged.group;
    // Rev 23: Pray carries no note or verse; Bible page and Pray before I eat sit directly under it.
    if (def.id === "l-pray") delete merged.note;
    // Rev 25: the Day N check-in item is only the progress photo and weigh-in.
    // Rev 27: weekly Monday check-in (days [1] comes from the default above); note is photo, weigh-in, body fat.
    if (def.id === "l-checkin" && existing && (existing.note === "Progress photo, weigh-in, body fat, BMI, measurements" || existing.note === "Progress photo, weigh-in")) merged.note = def.note;
    // Rev 28: Morning/Brunch labels and notes.
    if (def.id === "l-bible" && existing && (existing.label === "Read 1 page of the Bible" || existing.label === "Read one page of the Bible")) merged.label = def.label;
    if (def.id === "l-peptide-supps" && existing && existing.label === "Peptides supplements") merged.label = def.label;
    if (def.id === "l-stretch" && existing && existing.label === "Stretching (30 minutes minimum)") merged.label = def.label;
    if (def.id === "l-inversion" && existing && existing.label === "Inversion table — 5 minutes") merged.label = def.label;
    if (def.id === "l-cold" && existing && existing.label === "Cold plunge — 5 minutes") merged.label = def.label;
    if (def.id === "l-sermon" && existing && existing.label === "Sermon") merged.label = def.label;
    if (def.id === "l-sunlight") delete merged.note;
    if (def.id === "l-audiobook" && existing && existing.label === "Listen to 1 chapter of an audiobook") merged.label = def.label;
    if (def.id === "l-money" && existing && existing.label === "Complete the Money Workbook") merged.label = def.label;
    if (def.id === "l-bul" && existing && (existing.label === "Breakup Lounge work" || existing.label === "App work" || existing.label === "Founder")) merged.label = def.label;
    if (def.id === "l-foot" && existing && existing.label === "Foot scrub") merged.label = def.label;
    if (def.id === "l-neck" && existing?.note === OLD_NECK_NOTE) merged.note = def.note;
    if (def.id === "l-neck" && existing && OLD_NECK_LABELS.includes(existing.label)) merged.label = def.label;
    if (def.id === "l-quiet" && existing && OLD_QUIET_LABELS.includes(existing.label)) merged.label = def.label;
    if (def.id === "l-dict" && existing && (existing.label === OLD_DICT_LABEL || existing.label === "Dictionary word of the week")) merged.label = def.label;
    if (def.id === "l-dict" && existing?.note === OLD_DICT_NOTE) merged.note = def.note;
    if (def.id === "l-book" && existing?.label === OLD_BOOK_LABEL) merged.label = def.label;
    if (def.id === "l-payday" && existing && OLD_PAYDAY_LABELS.includes(existing.label)) merged.label = def.label;
    if (def.id === "l-payday" && sameDays(validDays(existing?.days), OLD_PAYDAY_DAYS)) merged.days = [...def.days!];
    // Self image is always private, even if an older store record omitted the flag.
    if (def.id === "l-selfimage") merged.private = true;
    if (def.id === "l-selfimage") merged.active = false;
    // Rev 30: Reminders group — reactivate Pray before I eat (keep history) and add Posture under a new id.
    if (def.id === "l-pray-meal" || def.id === "l-posture-reminder") {
      merged.active = true;
      merged.group = "reminders";
    }
    if (def.id === "l-posture-reminder") {
      merged.label = "Posture";
      delete merged.note;
    }
    return merged;
  });
  return [...out, ...stored.filter((i) => !LIFE_ITEMS.some((x) => x.id === i.id))];
}

/** Old default weekdays for Day trading (Mon-Fri) before DATA_REV 8. */
const OLD_TRADING_DAYS = [1, 2, 3, 4, 5];

function validDays(x: unknown): number[] | undefined {
  if (!Array.isArray(x)) return undefined;
  const days = [...new Set(x.filter((n): n is number => Number.isInteger(n) && n >= 0 && n <= 6))].sort();
  return days.length ? days : undefined;
}

function sameDays(a: number[] | undefined, b: number[]): boolean {
  return !!a && a.length === b.length && a.every((d, i) => d === b[i]);
}

function migrateSupplements(d: Partial<AppData>): Supplement[] {
  const stored = Array.isArray(d.supplements)
    ? (d.supplements as Supplement[]).filter((x) => x && typeof x.id === "string" && typeof x.name === "string")
    : null;
  if (!stored) return DEFAULT_SUPPLEMENTS.map((x) => ({ ...x }));
  const byId = new Map(stored.map((x) => [x.id, x]));
  const core = DEFAULT_SUPPLEMENTS.map((def) => {
    const existing = byId.get(def.id);
    if (!existing) return { ...def };
    const merged: Supplement = { ...def, ...existing, id: def.id, group: def.group, slot: def.slot };
    if (def.id === "s-aminos" && existing.name === "Amino acids") merged.name = "Aminos";
    else merged.name = existing.name;
    merged.active = existing.active !== false;
    merged.note = existing.note ?? "";
    return merged;
  });
  const extras = stored
    .filter((x) => !DEFAULT_SUPPLEMENTS.some((d) => d.id === x.id))
    .map((x) => {
      const group: "morning" | "night" = x.group === "night" || x.slot === "evening" || x.slot === "afternoon" ? "night" : "morning";
      return { ...x, group, slot: group === "night" ? ("evening" as const) : ("morning" as const) };
    });
  return [...core, ...extras];
}

function isStepsGoalDef(g: { id?: string; kind?: string }): boolean {
  return g.id === "g-steps" || g.kind === "steps";
}

/** Rev 16: drop the 10,000+ steps daily goal. Other goals and custom ones stay. */
function migrateGoalDefs(d: Partial<AppData>, fallback: GoalDef[]): GoalDef[] {
  const list = Array.isArray(d.goalDefs) ? (d.goalDefs as GoalDef[]) : fallback;
  return list.filter((g) => g && typeof g.id === "string" && typeof g.label === "string" && !isStepsGoalDef(g));
}

function isStockStepsTracker(t: TrackerDef): boolean {
  return t.kind === "number" && t.label === "Steps";
}

function migrateTrackers(d: Partial<AppData>): TrackerDef[] {
  if (!Array.isArray(d.trackers)) return [];
  return (d.trackers as TrackerDef[])
    .filter((t) => t && typeof t.id === "string" && typeof t.label === "string" && (t.kind === "check" || t.kind === "count" || t.kind === "number") && !isStockStepsTracker(t) && !isHydrationTracker(t))
    .map((t) => ({
      id: t.id,
      label: t.label.slice(0, 60),
      kind: t.kind,
      target: typeof t.target === "number" && t.target > 0 ? t.target : null,
      active: t.active !== false,
    }));
}

function numOrNull(v: unknown, min: number, max: number): number | null {
  return typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;
}

function migrateMeasureEntries(d: Partial<AppData>): MeasureEntry[] {
  if (!Array.isArray(d.measureEntries)) return [];
  const out: MeasureEntry[] = [];
  for (const raw of d.measureEntries as MeasureEntry[]) {
    if (!raw || typeof raw.id !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(raw.date || "")) continue;
    const kind: MeasureEntry["kind"] = raw.kind === "weekly" ? "weekly" : "monthly";
    const custom = raw.custom && typeof raw.custom === "object"
      ? Object.fromEntries(Object.entries(raw.custom).filter(([, v]) => v == null || (typeof v === "number" && Number.isFinite(v))))
      : undefined;
    out.push({
      id: raw.id,
      kind,
      date: raw.date,
      weightLb: numOrNull(raw.weightLb, 50, 500),
      waistIn: numOrNull(raw.waistIn, 10, 80),
      hipsIn: numOrNull(raw.hipsIn, 10, 80),
      chestIn: numOrNull(raw.chestIn, 10, 80),
      armsIn: numOrNull(raw.armsIn, 4, 40),
      thighsIn: numOrNull(raw.thighsIn, 6, 50),
      bodyFat: numOrNull(raw.bodyFat, 1, 70),
      bmi: numOrNull(raw.bmi, 10, 70),
      ...(custom && Object.keys(custom).length ? { custom } : {}),
    });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

function migrateCustomMeasureDefs(d: Partial<AppData>): CustomMeasureDef[] {
  if (!Array.isArray(d.customMeasureDefs)) return [];
  return (d.customMeasureDefs as CustomMeasureDef[])
    .filter((x) => x && typeof x.id === "string" && typeof x.name === "string")
    .map((x) => ({ id: x.id, name: x.name.slice(0, 24), unit: typeof x.unit === "string" && x.unit.trim() ? x.unit.trim().slice(0, 12) : "" }))
    .slice(0, 16);
}

const OLD_WATER_LABEL = "Water break — 8 oz";
const NEW_WATER_LABEL = "Water break — 10 oz";
/** Prior default hydration times (before DATA_REV 15). */
const OLD_HYDRATION_TIMES = ["07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:00", "20:00"];
/** Stock times from DATA_REV 25 (Calendar list), before the even 7 AM–8 PM spread in DATA_REV 31. */
const REV25_HYDRATION_TIMES = ["07:00", "08:15", "09:30", "10:45", "12:00", "13:15", "14:30", "15:45", "17:00", "18:30"];

/** Update stock hydration reminder labels and, for DATA_REV 15, stock times that still match the prior defaults. */
function migrateHydrationReminders(list: Reminder[], rev = DATA_REV): Reminder[] {
  const mapped = list.map((r) => {
    if (!r || r.kind !== "hydration") return r;
    let next = r;
    if (r.label === OLD_WATER_LABEL) next = { ...next, label: NEW_WATER_LABEL };
    // The 7 AM stock slot carries a light lemon cue (also upgrades the brief "Lemon water — 10 oz" label).
    if (r.id === "r-water-1" && (next.label === NEW_WATER_LABEL || next.label === "Lemon water — 10 oz" || next.label === "Water break — 10 oz + a little lemon")) next = { ...next, label: LEMON_WATER_LABEL };
    const m = /^r-water-(\d+)$/.exec(r.id);
    if (m) {
      const i = Number(m[1]) - 1;
      if (i >= 0 && i < HYDRATION_TIMES.length && (r.time === OLD_HYDRATION_TIMES[i] || r.time === REV25_HYDRATION_TIMES[i])) {
        next = { ...next, time: HYDRATION_TIMES[i] };
      }
    }
    return next;
  });
  if (rev >= 25) return mapped;
  // Rev 25: Google Calendar is the source of truth for water times. The ten stock slots (r-water-1..10)
  // sit at HYDRATION_TIMES, are switched on, and a missing slot is restored; stock ids past 10 are dropped.
  // Other (custom) reminders are left alone.
  const out: Reminder[] = [];
  const seen = new Set<number>();
  for (const r of mapped) {
    const m = r && r.kind === "hydration" ? /^r-water-(\d+)$/.exec(r.id) : null;
    if (!m) {
      out.push(r);
      continue;
    }
    const n = Number(m[1]);
    if (n < 1 || n > HYDRATION_TIMES.length || seen.has(n)) continue;
    seen.add(n);
    out.push({ ...r, time: HYDRATION_TIMES[n - 1], enabled: true });
  }
  const stock = HYDRATION_TIMES.flatMap((t, i): Reminder[] =>
    seen.has(i + 1) ? [] : [{ id: `r-water-${i + 1}`, kind: "hydration", label: i === 0 ? LEMON_WATER_LABEL : NEW_WATER_LABEL, time: t, enabled: true }],
  );
  const lead = out.filter((r) => r && r.kind === "hydration" && /^r-water-\d+$/.test(r.id));
  const rest = out.filter((r) => !(r && r.kind === "hydration" && /^r-water-\d+$/.test(r.id)));
  return [...[...lead, ...stock].sort((a, b) => a.time.localeCompare(b.time)), ...rest];
}




function migrateWordOfWeek(d: Partial<AppData>): Record<string, WordOfWeek> {
  const src = isObj(d.wordOfWeek) ? (d.wordOfWeek as Record<string, unknown>) : {};
  const out: Record<string, WordOfWeek> = {};
  for (const [k, v] of Object.entries(src)) {
    if (!isDateKey(k) || !isObj(v)) continue;
    const word = typeof v.word === "string" ? v.word : "";
    const meaning = typeof v.meaning === "string" ? v.meaning : "";
    if (!word.trim() && !meaning.trim()) continue;
    out[k] = { word, ...(meaning ? { meaning } : {}) };
  }
  return out;
}
