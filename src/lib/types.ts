// JaxFit data model. Everything lives on the device (see storage.ts).
export type Theme = "dark" | "light";
export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export type Slot = "morning" | "afternoon" | "evening";
export type ExerciseSection = "warmup" | "main" | "cardio" | "core" | "finish";
/** "scale" is the Monday check-in scale readout photo (not shown in the body-photo compare). */
export type PhotoAngle = "front" | "side" | "back" | "scale" | "other";
export type PeptideGroup = "morning" | "night";
export type MeasurementMode = "weekly" | "daily";
export type ReminderKind = "hydration" | "meal" | "supplement" | "custom";
export type GoalKind = "steps" | "water" | "protein" | "creatine" | "sleep" | "workout" | "custom";

export interface Settings {
  name: string;
  theme: Theme;
  startWeightLb: number;
  goalWeightLb: number;
  waterGoalOz: number;
  servingOz: number;
  proteinGoalMinG: number;
  proteinGoalMaxG: number;
  stepsGoal: number;
  sleepMinH: number;
  sleepMaxH: number;
  notificationsEnabled: boolean;
  hydrationRemindersEnabled: boolean;
  mealRemindersEnabled: boolean;
  supplementRemindersEnabled: boolean;
  /** "HH:MM" local time for the optional peptide log reminder */
  peptideReminderTime: string;
  /** "HH:MM" for the night-group peptide log reminder */
  nightPeptideReminderTime: string;
  /** 0 = Sunday … 6 = Saturday. Weekly weigh-in + body fat day (default Monday). */
  weighInWeekday: number;
  /** Measurements logged on the weigh-in day (weekly) or any day (daily) */
  measurementMode: MeasurementMode;
  /** Extra measurement names the owner added */
  customMeasurements: string[];
  /** Running: scheduled run weekdays (0 = Sun … 6 = Sat) and weekly minimum */
  runDays: number[];
  runWeeklyMin: number;
  /** Laser facial: day of month (1-28) and optional in-app reminder */
  laserDay: number;
  laserReminderEnabled: boolean;
  laserReminderTime: string;
  /** Display-only units for monthly/weekly measurement logs (stored as lb and inches). */
  measureWeightUnit: "lb" | "kg";
  measureLengthUnit: "in" | "cm";
  /** Weight goal range, stored in pounds. */
  weightGoalLowLb: number;
  weightGoalHighLb: number;
  weekStartsOn: 0 | 1;
  /** 90 Day Reset: Day 1 (YYYY-MM-DD). Editable in Settings. */
  resetStart: string;
}

export interface Habit {
  id: string;
  label: string;
  note?: string;
  active: boolean;
}

export interface GoalDef {
  id: string;
  label: string;
  kind: GoalKind;
  active: boolean;
}

export type MeasureKind = "monthly" | "weekly";

/** One dated measurements log. Monthly = full set (partial OK). Weekly = quick body fat / BMI / optional weight. */
export interface MeasureEntry {
  id: string;
  kind: MeasureKind;
  date: string;
  weightLb?: number | null;
  waistIn?: number | null;
  hipsIn?: number | null;
  chestIn?: number | null;
  armsIn?: number | null;
  thighsIn?: number | null;
  /** Body fat %, typed from her scale — never calculated. */
  bodyFat?: number | null;
  /** BMI, typed from her scale — never calculated from height. */
  bmi?: number | null;
  custom?: Record<string, number | null>;
}

export interface CustomMeasureDef {
  id: string;
  name: string;
  unit: string;
}

export type TrackerKind = "check" | "count" | "number";

/** Home-screen Daily Goals (check / count / number). Separate from the older fitness Goals tab. */
export interface TrackerDef {
  id: string;
  label: string;
  kind: TrackerKind;
  /** Target for count and number goals; null means no target yet. */
  target: number | null;
  active: boolean;
}

export interface Supplement {
  id: string;
  name: string;
  slot: Slot;
  /** Morning or night stack (afternoon/evening slots migrate to night). */
  group: "morning" | "night";
  note: string;
  active: boolean;
}

export interface Exercise {
  id: string;
  name: string;
  section: ExerciseSection;
  sets: number;
  reps: string;
  priority: boolean;
  /** Embed-safe URL (YouTube) verified to resolve and allow embedding, or one the owner pasted. */
  videoUrl?: string;
  videoNote?: string;
}

export interface Workout {
  id: string;
  position: number;
  name: string;
  focus: string;
  note?: string;
  active: boolean;
  exercises: Exercise[];
}

export interface Reminder {
  id: string;
  kind: ReminderKind;
  label: string;
  /** "HH:MM" 24h, local time */
  time: string;
  enabled: boolean;
}

export interface PeptideEntry {
  id: string;
  compound: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  amount: string;
  unit: string;
  concentration: string;
  notes: string;
  createdAt: string;
}

export interface ScheduleRef {
  id: string;
  title: string;
  importedAt: string;
  headers: string[];
  rows: string[][];
}

export interface SetLog {
  weight: number | null;
  reps: number | null;
  done: boolean;
}

export interface DayWorkout {
  kind: "workout" | "rest";
  workoutId?: string;
  status: "in_progress" | "completed";
  cardioChoice?: string;
  sets: Record<string, SetLog[]>;
  completedAt?: string;
}

export interface WaterExtra {
  id: string;
  oz: number;
  at: string;
}

export interface DayLog {
  morning: Record<string, boolean>;
  servings: boolean[];
  waterExtras: WaterExtra[];
  /** Goal snapshot so later goal changes don't rewrite history */
  waterGoalOz?: number;
  meals: Record<Meal, { protein: boolean; carbs: boolean; fats: boolean }>;
  workout?: DayWorkout;
  supplements: Record<string, boolean>;
  goals: Record<string, boolean>;
  steps: number | null;
  sleepHours: number | null;
  notes: string;
  /** Optional short self-image reflection (Morning Routine) */
  selfImageNote?: string;
  /** Daily Life "Self image" write-in (private; stripped from exports/backups without private items). */
  selfImageText?: string;
  /** Daily peptide checklist (Peptide Log), compound name → taken/logged */
  peptideChecks?: Record<string, boolean>;
  /** Peptides supplements check-in (Daily Life), "morning:Name" / "night:Name" → taken */
  peptideSched?: Record<string, boolean>;
  weighInDone?: boolean;
  bodyFatDone?: boolean;
  /** Home Daily Goals values for this date (id → boolean for check, number for count/number). */
  trackers?: Record<string, number | boolean>;
  /** Evening Winning Streak: one line on why this day was a win. Kept as a fallback after winningNotes. */
  winningNote?: string;
  /** Evening Winning Streak: one or more paragraph entries for the day. */
  winningNotes?: string[];
  /** Daily Life checklist, item id → done */
  life?: Record<string, boolean>;
  /** Weekly schedule checklist for this date, item id → done. A new date starts empty. */
  schedule?: Record<string, boolean>;
  /** Additional (unnumbered) extras for this date: done + optional time/what note. */
  additional?: Record<string, AdditionalLog>;
  /** Running: ran this day (kept in sync with runDone for calendar marks). */
  run?: boolean;
  /** Afternoon Gym item: Gym checkbox (independent of Running). */
  gymDone?: boolean;
  /** Afternoon Gym item: Running checkbox (independent of Gym). */
  runDone?: boolean;
  /** Afternoon Running item (l-running): what she ran today. */
  runningNote?: string;
  /** Workout notes: how the session felt, energy, anything (also on rest days) */
  workoutNote?: string;
  updatedAt?: string;
}

export interface Measurements {
  waist: number | null;
  hips: number | null;
  thigh: number | null;
  arm: number | null;
  chest?: number | null;
  neck?: number | null;
  shoulders?: number | null;
  calf?: number | null;
  custom?: Record<string, number | null>;
}

export interface PhotoMeta {
  id: string;
  date: string;
  angle: PhotoAngle;
  /** Optional typed label for "other" body photos (e.g. "Flex"). Missing on older photos. */
  label?: string;
  mime: string;
  createdAt: string;
}

export interface AdditionalLog {
  done?: boolean;
  /** Free-text time or what (e.g. "7 PM pickleball"). */
  note?: string;
}

export interface WordOfWeek {
  word: string;
  meaning?: string;
}

export interface AppData {
  version: 1;
  settings: Settings;
  morningHabits: Habit[];
  goalDefs: GoalDef[];
  supplements: Supplement[];
  workouts: Workout[];
  reminders: Reminder[];
  peptideCompounds: string[];
  peptideEntries: PeptideEntry[];
  /** Compounds with the optional "time to log" reminder switched on */
  peptideReminderCompounds: string[];
  /** Local date (YYYY-MM-DD) the peptide log reminder last fired; once-per-day dedupe */
  peptideReminderLastFired?: string;
  peptideReminderLastFiredNight?: string;
  /** compound name → group (missing = morning) */
  peptideGroups: Record<string, PeptideGroup>;
  /** body fat % by date (weekly weigh-in) */
  bodyFat: Record<string, number>;
  /** Home Daily Goals definitions (values live on each day). */
  trackers: TrackerDef[];
  /** Daily Life checklist items (home screen) */
  lifeItems: LifeItem[];
  /** Laser facial done, "YYYY-MM" → date checked */
  laserDone: Record<string, string>;
  laserReminderLastFired?: string;
  /** Monthly + weekly measurement logs (separate from the weekly weigh-in and Body Progress measurements). */
  measureEntries: MeasureEntry[];
  /** Custom measurement definitions (name + unit she typed). */
  customMeasureDefs: CustomMeasureDef[];
  /** When set, a goal physique photo exists in IndexedDB under this id (not in JSON by default). */
  goalPhotoId?: string;
  /** data migration revision */
  rev?: number;
  /** Word of the week, keyed by that week's Monday (YYYY-MM-DD). */
  wordOfWeek: Record<string, WordOfWeek>;
  scheduleRefs: ScheduleRef[];
  days: Record<string, DayLog>;
  weights: Record<string, number>;
  measurements: Record<string, Measurements>;
  photos: PhotoMeta[];
}

export interface LifeItem {
  id: string;
  label: string;
  note?: string;
  active: boolean;
  /** When true, label/note and per-day checks are left out of exports unless she opts in. */
  private?: boolean;
  /** Weekdays this item applies to (0 = Sun … 6 = Sat). Missing = every day. */
  days?: number[];
  /** Part of the 90 Day Reset section; applies from the reset start date on. */
  reset?: boolean;
  /** Shown only on 90 Day Reset check-in days (Day 1, 30, 60, 90). */
  checkin?: boolean;
  /** Home collapsible group id (see LIFE_GROUPS). Missing = ungrouped, in list order. */
  group?: string;
}
