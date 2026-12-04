// FIT JAX data model. Everything lives on the device (see storage.ts).
export type Theme = "dark" | "light";
export type Meal = "breakfast" | "lunch" | "dinner" | "snack";
export type Slot = "morning" | "afternoon" | "evening";
export type ExerciseSection = "warmup" | "main" | "cardio" | "core" | "finish";
export type PhotoAngle = "front" | "side" | "back";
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
  weekStartsOn: 0 | 1;
}

export interface Habit {
  id: string;
  label: string;
  active: boolean;
}

export interface GoalDef {
  id: string;
  label: string;
  kind: GoalKind;
  active: boolean;
}

export interface Supplement {
  id: string;
  name: string;
  slot: Slot;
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
  /** Daily peptide checklist (Peptide Log), compound name → taken/logged */
  peptideChecks?: Record<string, boolean>;
  weighInDone?: boolean;
  bodyFatDone?: boolean;
  /** Daily Life checklist, item id → done */
  life?: Record<string, boolean>;
  /** Running: ran this day */
  run?: boolean;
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
  mime: string;
  createdAt: string;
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
  /** Daily Life checklist items (home screen) */
  lifeItems: LifeItem[];
  /** Laser facial done, "YYYY-MM" → date checked */
  laserDone: Record<string, string>;
  laserReminderLastFired?: string;
  /** data migration revision */
  rev?: number;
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
}
