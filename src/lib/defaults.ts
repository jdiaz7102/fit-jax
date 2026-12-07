import type { AppData, Exercise, ExerciseSection, LifeItem, Supplement, Workout } from "./types";
import { VERIFIED_VIDEOS } from "./videos";

// Stable ids keep history linked to exercises even if names are edited later.
function ex(
  id: string,
  name: string,
  section: ExerciseSection,
  sets: number,
  reps: string,
  opts: { priority?: boolean; video?: string } = {},
): Exercise {
  const v = VERIFIED_VIDEOS[opts.video ?? name];
  return {
    id,
    name,
    section,
    sets,
    reps,
    priority: !!opts.priority,
    ...(v ? { videoUrl: `https://www.youtube-nocookie.com/embed/${v.id}`, videoNote: `${v.title} — ${v.channel}` } : {}),
  };
}

export const DEFAULT_WORKOUTS: Workout[] = [
  {
    id: "w1",
    position: 1,
    name: "Day 1",
    focus: "Glutes + Quads + Lower Abs",
    active: true,
    exercises: [
      ex("w1-warm", "Incline Treadmill Walk, Jog or Row", "warmup", 1, "10+ min", { video: "Incline Treadmill Walk" }),
      ex("w1-hipthrust", "Barbell Hip Thrusts", "main", 3, "8", { priority: true, video: "Barbell Hip Thrust" }),
      ex("w1-bss", "Bulgarian Split Squats", "main", 3, "8 each leg", { video: "Bulgarian Split Squat" }),
      ex("w1-legpress", "Leg Press", "main", 3, "8", { video: "Leg Press" }),
      ex("w1-lunges", "Walking Lunges", "main", 3, "8 each leg", { video: "Walking Lunges" }),
      ex("w1-abductor", "Hip Abductor Machine", "main", 3, "8", { video: "Hip Abductor Machine" }),
      ex("w1-hkr", "Hanging Knee Raises", "core", 3, "8", { video: "Hanging Knee Raise" }),
      ex("w1-deadbug", "Dead Bugs", "core", 3, "8", { video: "Dead Bug" }),
      ex("w1-finish", "Ski Machine", "finish", 1, "10+ min", { video: "Ski Machine" }),
    ],
  },
  {
    id: "w2",
    position: 2,
    name: "Day 2",
    focus: "Back + Shoulders + Waist",
    active: true,
    exercises: [
      ex("w2-warm", "Row Machine", "warmup", 1, "10+ min", { video: "Row Machine" }),
      ex("w2-latpd", "Lat Pulldowns", "main", 3, "8", { priority: true, video: "Lat Pulldown" }),
      ex("w2-seatedrow", "Neutral Grip Seated Row", "main", 3, "8", { video: "Neutral Grip Seated Cable Row" }),
      ex("w2-dbrow", "Single Arm Dumbbell Row", "main", 3, "8", { video: "Single Arm Dumbbell Row" }),
      ex("w2-facepull", "Face Pulls", "main", 3, "8", { video: "Face Pull" }),
      ex("w2-dbpress", "Dumbbell Shoulder Press", "main", 3, "8", { video: "Dumbbell Shoulder Press" }),
      ex("w2-latraise", "Lateral Raises", "main", 3, "8", { priority: true, video: "Dumbbell Lateral Raise" }),
      ex("w2-pallof", "Pallof Press", "core", 3, "8 each side", { video: "Pallof Press" }),
      ex("w2-sideplank", "Side Plank", "core", 3, "30 sec each side", { video: "Side Plank" }),
      ex("w2-finish", "Run", "finish", 1, "1+ mile"),
    ],
  },
  {
    id: "w3",
    position: 3,
    name: "Day 3",
    focus: "Fat Loss + Abs",
    note: "Choose one cardio activity, then 3 rounds of the core circuit.",
    active: true,
    exercises: [
      ex("w3-incline", "Incline Walk", "cardio", 1, "1+ mile", { video: "Incline Treadmill Walk" }),
      ex("w3-run", "Run", "cardio", 1, "1+ mile"),
      ex("w3-ski", "Ski Machine", "cardio", 1, "15+ min", { video: "Ski Machine" }),
      ex("w3-hlr", "Hanging Leg Raises", "core", 3, "8", { video: "Hanging Leg Raise" }),
      ex("w3-cablecrunch", "Cable Crunches", "core", 3, "8", { video: "Cable Crunch" }),
      ex("w3-twist", "Russian Twists", "core", 3, "8", { video: "Russian Twist" }),
      ex("w3-plank", "Plank", "core", 3, "60 sec", { video: "Plank" }),
      ex("w3-vacuum", "Vacuum Holds", "core", 3, "20 sec", { video: "Stomach Vacuum" }),
      ex("w3-stretch", "Stretching", "finish", 1, "Finish"),
    ],
  },
  {
    id: "w4",
    position: 4,
    name: "Day 4",
    focus: "Glutes + Hamstrings",
    active: true,
    exercises: [
      ex("w4-warm", "Incline Treadmill Walk", "warmup", 1, "10+ min", { video: "Incline Treadmill Walk" }),
      ex("w4-rdl", "Romanian Deadlifts", "main", 3, "8", { priority: true, video: "Romanian Deadlift" }),
      ex("w4-hipthrust", "Heavy Hip Thrusts", "main", 3, "8", { priority: true, video: "Barbell Hip Thrust" }),
      ex("w4-hamcurl", "Hamstring Curl", "main", 3, "8", { video: "Lying Hamstring Curl" }),
      ex("w4-stepup", "Step Ups", "main", 3, "8 each leg", { video: "Dumbbell Step Up" }),
      ex("w4-lunges", "Walking Lunges", "main", 3, "8 each leg", { video: "Walking Lunges" }),
      ex("w4-cableabd", "Cable Hip Abduction", "main", 3, "8", { video: "Cable Hip Abduction" }),
      ex("w4-calf", "Seated Calf Raises", "main", 3, "8", { video: "Seated Calf Raise" }),
      ex("w4-hkr", "Hanging Knee Raises", "core", 3, "8", { video: "Hanging Knee Raise" }),
      ex("w4-finish", "Run", "finish", 1, "1+ mile"),
    ],
  },
  {
    id: "w5",
    position: 5,
    name: "Day 5",
    focus: "Shoulders + Upper Body Shape",
    active: true,
    exercises: [
      ex("w5-warm", "Row Machine", "warmup", 1, "10+ min", { video: "Row Machine" }),
      ex("w5-incline", "Incline Dumbbell Press", "main", 3, "8", { video: "Incline Dumbbell Press" }),
      ex("w5-dbpress", "Dumbbell Shoulder Press", "main", 3, "8", { video: "Dumbbell Shoulder Press" }),
      ex("w5-latraise", "Lateral Raises", "main", 3, "8", { priority: true, video: "Dumbbell Lateral Raise" }),
      ex("w5-cablelat", "Cable Lateral Raises", "main", 3, "8", { video: "Cable Lateral Raise" }),
      ex("w5-pushdown", "Rope Pushdowns", "main", 3, "8", { video: "Rope Tricep Pushdown" }),
      ex("w5-ohext", "Overhead Cable Extensions", "main", 3, "8", { video: "Overhead Cable Tricep Extension" }),
      ex("w5-curl", "Bicep Curls", "main", 3, "8", { video: "Dumbbell Bicep Curl" }),
      ex("w5-cablecrunch", "Cable Crunches", "core", 3, "8", { video: "Cable Crunch" }),
      ex("w5-finish", "Ski Machine", "finish", 1, "15+ min", { video: "Ski Machine" }),
    ],
  },
  {
    id: "w6",
    position: 6,
    name: "Day 6",
    focus: "Strongman",
    active: true,
    exercises: [
      ex("w6-warm", "Row Machine or Incline Walk", "warmup", 1, "10 min", { video: "Row Machine" }),
      ex("w6-sledpush", "Sled Push (heavy)", "main", 5, "40 ft"),
      ex("w6-tire", "Tire Flips", "main", 3, "8"),
      ex("w6-farmer", "Farmer's Carry", "main", 4, "60 ft"),
      ex("w6-sandbag", "Sandbag Carry or Sandbag Over-the-Shoulder", "main", 4, "10 ft / 8 reps"),
      ex("w6-sleddrag", "Sled Drag (backward)", "main", 3, "60 ft"),
      ex("w6-deadlift", "Deadlift or Trap Bar Deadlift", "main", 3, "8", { priority: true }),
      ex("w6-ropes", "Battle Ropes", "main", 4, "30 sec"),
      ex("w6-plank", "Plank", "core", 3, "60 sec", { video: "Plank" }),
      ex("w6-finish", "Stretching or Easy Walk", "finish", 1, "10 min"),
    ],
  },
];

/** Short plain-language training notes shown wherever the plan or a workout is shown (not stored per workout). */
export const PROGRESSION_NOTE = "When all 3 sets hit 8 reps for 2 sessions in a row on a lift, add 5 lb (lower body) or 2.5 lb (upper body) next session.";
export const DELOAD_NOTE = "Every 4–6 weeks, take a deload week: same exercises, about 40% less weight or sets.";

export const HYDRATION_TIMES = ["07:00", "08:25", "09:55", "11:20", "12:45", "14:15", "15:40", "17:05", "18:35", "20:00"];

/** Spoken time for a hydration slot, e.g. "7 AM", "8:15 AM", "Noon". */
export function waterCheckTimeLabel(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  const hour12 = ((h + 11) % 12) + 1;
  return h === 12 && m === 0 ? "Noon" : m === 0 ? `${hour12} ${ap}` : `${hour12}:${String(m).padStart(2, "0")} ${ap}`;
}

/** Checklist label for a hydration slot, e.g. "7 AM — 10 oz water". */
export function waterCheckLabel(hhmm: string, oz = 10): string {
  return `${waterCheckTimeLabel(hhmm)} — ${oz} oz water${hhmm === LEMON_WATER_TIME ? " + 🍋 lemon" : ""}`;
}

/** The first hydration slot (7 AM) adds a light lemon cue; all others are plain water. */
export const LEMON_WATER_TIME = "07:00";
export const LEMON_WATER_LABEL = "Water break — 10 oz + 🍋 lemon";

/** Data revision: 2 = Morning Routine is Breakfast / Self-image / Peptides; weekly weigh-in in Body Progress. */
/** 3 = Day 6 (Strongman). 4 = Daily Life / running / laser / notes.
 *  5 = Breakfast rename, Self image + privacy, Weights, home Daily Goals, supplement stack, peptide/supplement calendar marks, monthly+weekly Measurements. */
/** 19 = Morning sunlight (l-sunlight): a daily morning item right after Pray at the top of Daily Life. */
/** 20 = Standalone "Red light therapy mask" (l-redlight) removed (kept inside "Thirty minutes of quiet time / red light mask"); Winning Streak moves to the very end, after the 90 Day Reset items. */
/** 21 = Inversion table (l-inversion): a daily item directly under Cold plunge. */
/** 22 = Day 1/30/60/90 check-in (l-checkin) first in the 90 Day Reset section on check-in days; Winning Streak renders at the very bottom of Daily Life; 7 AM water label uses the lemon emoji. */
/** 23 = Read 1 page of the Bible and Pray before I eat move directly under Pray (out of the 90 Day Reset); Pray loses any note. */
/** 24 = Top order Pray, Pray before I eat, Morning sunlight, Bible page, Watch a sermon (new), Peptides supplements (new), then Day trading. */
/** 27 = Navigation + home restructure: tabs Home, Workouts, Winning streak, Water, Word of the week, More; Pray..Day trading in one collapsible Morning group; check-in (l-checkin) is a weekly Monday check-in (days [1], label "Monday check-in", note "Progress photo, weigh-in, body fat") with Progress photos + Scale sections; photo kinds "scale" and "other" (+ optional label) added; DayLog.selfImageText (private Self image write-in) added, no data migration needed. Past milestone data is kept. */
/** 26 = Peptides supplements (l-peptide-supps) opens a per-day peptide check-in from Jax's pasted schedule (stored in DayLog.peptideSched); Morning/Night groups, Full week toggle. No data migration needed. */
/** 25 = Water reminders match Google Calendar one to one: stock slots r-water-1..10 at 07:00, 08:15, 09:30, 10:45, 12:00, 13:15, 14:30, 15:45, 17:00, 18:30 (10 oz each), switched on, missing slots restored. The Day N check-in item (l-checkin) note is just "Progress photo, weigh-in". */
/** 28 = 9-tab nav (Home, Workouts, Streak, Water, Word, Night, Pray before I eat, Posture, More). Home groups Morning + Afternoon (no subtitles). Night tab: Word of the week, Arts and crafts, Exfoliate feet (was Foot scrub), Facial (new), Neck work (moved from Home, note kept), Quiet time. Morning adds Mirroring (l-mirroring, every day) immediately before Day trading prayer. Pray-before-I-eat tab (/pray/, l-pray-meal only). Empty Posture tab (/posture/, header only, no items). Combined Reminders tab and l-posture-aware are removed; retired l-posture stays dropped. No Things to remember on Home. l-bul is App Dev, last in Afternoon (migrates Breakup Lounge work / App work / Founder). l-wealth dropped. Gym is two independent checkboxes (gymDone/runDone); l-running has a per-day note. Winning Streak is multi-entry (winningNotes, keeps winningNote). Monthly weigh-in and Monthly pictures split; weekly log shares the scale photo. */
/** 29 = Home is only Morning, Afternoon and Night groups. 6-tab nav (Home, Workouts, Streak, Water, Word, More). Night moves onto Home; /night/, /pray/, /posture/, /schedule/ redirect. Standalone Running (l-running) retired and runningNote dropped. l-checkin and l-cook retired (photos/logs kept). Self image and Pray before I eat are inactive (write-ins and history kept). Audiobook and Money workbook stay in Afternoon without a reset flag. 90 Day Reset is removed from the UI (start-date setting, ResetCard, pills, schedule, monthly weigh-in/pictures labels) without deleting stored photos, measurements, or logs. */
/** 30 = Home visual refresh: four group cards (Morning amber, Afternoon teal, Night indigo, Reminders lavender) with icon badges, "X of Y done" counts, progress bars, and a day header with the date plus a whole-day ring from those counts; expanded checkboxes use each group's color. Reminders sits under Night with reactivated l-pray-meal (history kept) and new l-posture-reminder (label "Posture", no note). Retired l-posture and l-posture-aware stay filtered. More display-only removals: Morning routine, Nutrition, Workout program, Supplements, Daily habits, Daily goals (Settings editors and data kept). Weekly weigh-in, Progress photos and charts, Settings, and Backup and export are plain rows; Monthly pictures is the only dropdown (PIN-gated, Change PIN, relock, multi-select upload). Settings Goals shows Water, Start weight, Goal weight, Sleep (protein and serving size hidden, data kept). Water slot times and ids are unchanged. No notification code. */
/** 31 = Night item "Sit with God" (l-sit-with-god) directly before Quiet time / red light mask 30 minutes (new for existing data). Water stock slots r-water-1..10 move to 07:00, 08:25, 09:55, 11:20, 12:45, 14:15, 15:40, 17:05, 18:35, 20:00 when they still match the prior Calendar defaults; 10 oz, ids, and logged servings stay. More: Progress photos and charts removed (route and data kept); Monthly pictures renamed Monthly photos with per-date filtering. Nutrition tab and other Nutrition labels removed from display (meal data kept). Peptide check-in always shows Morning and Night sections. Peptide log on More rebuilt (manual entry + schedule quick-log). Home month strip picks a date for the four group cards. No notification code. */
/** 32 = Monday peptide schedule: morning BPC-157 1 mg (20 units) and GHK-Cu 2.5 mg (10 units); night Ipamorelin 200 mcg (4 units) and CJC - 200 mcg (4 Units) only. Other days and PEPTIDE_TOTALS are unchanged. Stored peptideSched check-offs are kept (keys are slot-prefixed). */
export const DATA_REV = 32;
/** 6 = 90 Day Reset: weekday-aware Daily Life items, reset start date. Migration only adds. 12 = quiet time label. */
/** 7 = Rename Daily Life label "Neck hump" to "Neck stretch" (id l-neck unchanged). */
/** 8 = Day trading is Mon-Thu only (was Mon-Fri). Breakup Lounge work stays Mon-Fri. */
/** 9 = Cold plunge (l-cold) is Mon, Tue, Wed and Saturday only. */
/** 10 = Breakup Lounge work (l-bul) applies every day, including Saturday and Sunday. */
/** 11 = Quiet time label is 15 minutes (was 20) when the stored label is still the old default. */
/** 12 = Quiet time is 30 min with the red light mask at night; l-dict becomes Dictionary word of the week; l-book wording. */
/** 13 = l-neck label is Neck work; Day 3 workout no longer includes a Pickleball checklist exercise; l-payday is Pay self on Thursday only; quiet time label is Thirty minutes of quiet time / red light mask. */
/** 14 = Monthly Laser facial is removed from Daily Life; the 6-week Face laser Sunday item is the only laser item. Stored laserDay / laserDone fields are left in place. */
/** 15 = Timed Water checklist (10 × 10 oz). Stock hydration reminder times move to the new slots when they still match the prior defaults. Existing servings, extras, and the Dec 7 reset start are left in place. */
/** 16 = Drop the 10,000+ steps daily goal (g-steps) and the home Daily Goals Water tracker. Stored steps history, stepsGoal, servings, and water extras are left in place. */
/** 17 = Workout plan: 3×8 on rep-based lifts, 6–8 exercises per day, progression + deload notes. Stored stock exercises that still match the old defaults are updated or trimmed; edited and custom exercises, logs, and weights are left in place. */
/** 18 = Winning Streak (l-winning): a daily evening one-line entry at the end of the Daily Life (non-reset) items. Existing items and day logs are left in place. */

/** Daily Life checklist, in Jax's order. */
export const WEEKDAYS_MON_THU = [1, 2, 3, 4];
export const WEEKDAYS_MON_FRI = [1, 2, 3, 4, 5];
export const COLD_PLUNGE_DAYS = [1, 2, 3, 6];
/** Default 90 Day Reset Day 1. */
export const RESET_START_DEFAULT = "2026-12-07";

export const RESET_LENGTH = 90;
/** The five Sunday reflection prompts shown under "Weekly reflection". */
export const REFLECTION_PROMPTS = [
  "What am I grateful for this week?",
  "What did I do well?",
  "What did I miss?",
  "What needs improvement next week?",
  "What actions will I take to show up better next week?",
];

export const LIFE_GROUPS: { id: string; label: string; home?: boolean }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "night", label: "Night" },
  { id: "reminders", label: "Reminders" },
];

export const LIFE_ITEMS: LifeItem[] = [
  // Morning (Home dropdown, no subtitle)
  { id: "l-pray", label: "Pray", active: true, group: "morning" },
  { id: "l-supps", label: "Supplements", active: true, group: "morning" },
  { id: "l-bible", label: "Read Bible", active: true, group: "morning" },
  { id: "l-inversion", label: "Inversion table", active: true, group: "morning" },
  { id: "l-cold", label: "Cold plunge", active: true, days: COLD_PLUNGE_DAYS, group: "morning" },
  { id: "l-sunlight", label: "Morning sunlight", active: true, group: "morning" },
  { id: "l-peptide-supps", label: "Peptides", active: true, group: "morning" },
  { id: "l-breakfast", label: "Breakfast", active: true, group: "morning" },
  { id: "l-sermon", label: "Watch a sermon", active: true, group: "morning" },
  { id: "l-mirroring", label: "Mirroring", active: true, group: "morning" },
  { id: "l-trade-prayer", label: "Day trading prayer", note: "A little prayer before I sit down to trade.", active: true, days: WEEKDAYS_MON_THU, group: "morning" },
  { id: "l-trading", label: "Day trading", active: true, days: WEEKDAYS_MON_THU, group: "morning" },
  // Afternoon (Home dropdown, no subtitle)
  { id: "l-creatine", label: "Creatine", active: true, group: "afternoon" },
  { id: "l-aminos", label: "Aminos", active: true, group: "afternoon" },
  { id: "l-gym", label: "Gym", active: true, group: "afternoon" },
  { id: "l-stretch", label: "Stretching 30 minutes", active: true, group: "afternoon" },
  { id: "l-lunch", label: "Lunch", active: true, group: "afternoon" },
  { id: "l-audiobook", label: "Audiobook", active: true, group: "afternoon" },
  { id: "l-money", label: "Money workbook", active: true, group: "afternoon" },
  { id: "l-bul", label: "App Dev", active: true, group: "afternoon" },
  // Night (Home dropdown, no subtitle)
  { id: "l-dict", label: "Word of the week", note: "1 new word a week: pick a fresh word Monday, use the same word Monday through Thursday.", active: true, reset: true, days: [1, 2, 3, 4], group: "night" },
  { id: "l-arts", label: "Arts and crafts", active: true, group: "night" },
  { id: "l-foot", label: "Exfoliate feet", active: true, group: "night" },
  { id: "l-facial", label: "Facial", active: true, group: "night" },
  { id: "l-neck", label: "Neck work", note: "Neck correction", active: true, group: "night" },
  { id: "l-sit-with-god", label: "Sit with God", active: true, group: "night" },
  { id: "l-quiet", label: "Quiet time / red light mask 30 minutes", active: true, reset: true, group: "night" },
  // Reminders (Home dropdown, directly under Night). Plain checklist only; no notification code.
  { id: "l-pray-meal", label: "Pray before I eat", active: true, group: "reminders" },
  { id: "l-posture-reminder", label: "Posture", active: true, group: "reminders" },
  // Hidden from Home and other UI; stored history (including Self image write-ins) is kept.
  { id: "l-selfimage", label: "Self image", note: "Take a moment to check in with how you see yourself today.", active: false, private: true },
  { id: "l-book", label: "Read one chapter of a physical book", active: false, reset: true },
  { id: "l-payday", label: "Pay self", active: false, reset: true, days: [4] },
  { id: "l-grounding", label: "Grounding outdoors: nature", active: false, reset: true, days: [6] },
  { id: "l-church", label: "Church", active: false, reset: true, days: [0] },
  { id: "l-reflect", label: "Weekly reflection (journal entry)", active: false, reset: true, days: [0] },
  { id: "l-winning", label: "Winning Streak", active: true },
];

export const MORNING_HABITS = [
  { id: "m-selfimage", label: "Self-image", active: true },
  { id: "m-breakfast", label: "Breakfast", active: true },
  { id: "m-weights", label: "Weights", note: "Log your lifts for the day.", active: true },
  { id: "m-peptides", label: "Peptides", active: true },
];
/** Old Morning Routine items (rev 1). Kept in storage (inactive) so history and exports stay intact. */
export const RETIRED_MORNING_IDS = ["m-weighin", "m-coffee", "m-creatine", "m-aminos", "m-supps"];

/** Default supplement stack. Morning/night groups. Names live in this public file — see report. */
export const DEFAULT_SUPPLEMENTS: Supplement[] = [
  { id: "s-creatine", name: "Creatine", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-aminos", name: "Aminos", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-d3k2", name: "Vitamin D3 + K2", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-thyroid", name: "Armor Thyroid", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-adderall", name: "Adderall", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-bcomplex", name: "Vitamin B complex", slot: "morning", group: "morning", note: "", active: true },
  { id: "s-zinc", name: "Zinc", slot: "evening", group: "night", note: "", active: true },
  { id: "s-magnesium", name: "Magnesium", slot: "evening", group: "night", note: "", active: true },
  { id: "s-ashwagandha", name: "Ashwagandha", slot: "evening", group: "night", note: "", active: true },
];

export const DEFAULT_PEPTIDES = ["Retatrutide", "BPC-157", "GHK-Cu", "TB-500", "MOTS-C", "Ipamorelin", "CJC-1295"];

export function createDefaultData(): AppData {
  return {
    version: 1,
    settings: {
      name: "Jax",
      theme: "dark",
      startWeightLb: 160,
      goalWeightLb: 130,
      waterGoalOz: 80,
      servingOz: 10,
      proteinGoalMinG: 120,
      proteinGoalMaxG: 140,
      stepsGoal: 10000,
      sleepMinH: 7,
      sleepMaxH: 8,
      notificationsEnabled: false,
      hydrationRemindersEnabled: true,
      mealRemindersEnabled: true,
      supplementRemindersEnabled: true,
      peptideReminderTime: "08:00",
      nightPeptideReminderTime: "21:00",
      weighInWeekday: 1,
      measurementMode: "weekly",
      customMeasurements: [],
      runDays: [1, 3, 5],
      runWeeklyMin: 3,
      laserDay: 1,
      laserReminderEnabled: false,
      laserReminderTime: "10:00",
      measureWeightUnit: "lb",
      measureLengthUnit: "in",
      weightGoalLowLb: 125,
      weightGoalHighLb: 130,
      weekStartsOn: 0,
      resetStart: RESET_START_DEFAULT,
    },
    morningHabits: [...MORNING_HABITS.map((h) => ({ ...h }))],
    goalDefs: [
      { id: "g-water", label: "80 oz of water", kind: "water", active: true },
      { id: "g-protein", label: "Protein-rich meals", kind: "protein", active: true },
      { id: "g-creatine", label: "Creatine", kind: "creatine", active: true },
      { id: "g-sleep", label: "7–8 hours of sleep", kind: "sleep", active: true },
      { id: "g-workout", label: "Scheduled workout or rest day", kind: "workout", active: true },
    ],
    supplements: DEFAULT_SUPPLEMENTS.map((x) => ({ ...x })),
    trackers: [],
    measureEntries: [],
    customMeasureDefs: [],
    workouts: structuredClone(DEFAULT_WORKOUTS),
    reminders: [
      ...HYDRATION_TIMES.map((t, i) => ({ id: `r-water-${i + 1}`, kind: "hydration" as const, label: i === 0 ? LEMON_WATER_LABEL : "Water break — 10 oz", time: t, enabled: true })),
      { id: "r-meal-breakfast", kind: "meal", label: "Breakfast: protein, carbs, fats", time: "08:00", enabled: true },
      { id: "r-meal-lunch", kind: "meal", label: "Lunch: protein, carbs, fats", time: "12:30", enabled: true },
      { id: "r-meal-dinner", kind: "meal", label: "Dinner: protein, carbs, fats", time: "18:30", enabled: true },
      { id: "r-supp-morning", kind: "supplement", label: "Morning supplements", time: "08:00", enabled: true },
      { id: "r-supp-afternoon", kind: "supplement", label: "Afternoon supplements", time: "14:00", enabled: false },
      { id: "r-supp-evening", kind: "supplement", label: "Evening supplements", time: "20:30", enabled: false },
    ],
    peptideCompounds: [...DEFAULT_PEPTIDES],
    peptideEntries: [],
    peptideReminderCompounds: [],
    peptideGroups: Object.fromEntries(DEFAULT_PEPTIDES.map((p) => [p, "morning" as const])),
    bodyFat: {},
    lifeItems: LIFE_ITEMS.map((i) => ({ ...i, ...(i.days ? { days: [...i.days] } : {}) })),
    laserDone: {},
    rev: DATA_REV,
    wordOfWeek: {},
    scheduleRefs: [],
    days: {},
    weights: {},
    measurements: {},
    photos: [],
  };
}
