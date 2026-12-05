import { addDays, fromKey } from "./dates";
import { RESET_LENGTH } from "./defaults";
import { suggestWorkout } from "./rotation";
import type { AppData, Workout } from "./types";

/** Whole days from a to b (DST safe). */
export function daysBetween(a: string, b: string): number {
  return Math.round((fromKey(b).getTime() - fromKey(a).getTime()) / 86400000);
}

export type ResetState = "before" | "active" | "done";
export interface ResetStatus {
  state: ResetState;
  /** 1-based day number (<1 before the start, >90 after the end). */
  day: number;
  /** Days until Day 1 (only when state is "before"). */
  daysUntil: number;
  total: number;
}

/** Where `date` falls in the 90 Day Reset that starts on settings.resetStart. */
export function resetStatus(data: AppData, date: string): ResetStatus {
  const day = daysBetween(data.settings.resetStart, date) + 1;
  const state: ResetState = day < 1 ? "before" : day > RESET_LENGTH ? "done" : "active";
  return { state, day, daysUntil: state === "before" ? 1 - day : 0, total: RESET_LENGTH };
}

export const RESET_MILESTONES = [1, 30, 60, 90] as const;

/** Check-in marker for `date`: Day 1, 30, 60 or 90 of the reset, else null. */
export function resetMilestone(data: AppData, date: string): number | null {
  const st = resetStatus(data, date);
  return st.state === "active" && (RESET_MILESTONES as readonly number[]).includes(st.day) ? st.day : null;
}

/** Date of Day n of the reset. */
export function resetDate(data: AppData, n: number): string {
  return addDays(data.settings.resetStart, n - 1);
}

export const CHECKIN_ITEMS = ["Progress photo", "Weigh-in", "Body fat", "BMI", "Measurements"];

export interface DayPlan {
  weekday: number;
  morning: string[];
  afternoon: string[];
  evening: string[];
}

const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekdayName = (n: number) => WD[n];

const SHOWER_MON_THU = "8:05 AM Shower";
export const MONDAY_SHOWER = "8:05 AM Shower (Monday: weigh-in, body fat and BMI log first, before the shower)";

/** Timed Monday-Thursday morning on the Weekly schedule (display only; no alarms). */
export const WEEKDAY_MORNING_MON_THU = [
  "6:30 AM Wake up, pray, pray for others",
  "6:40 AM 1 page of Bible, then 20 min quiet time",
  "7:05 AM Peptides and morning supplements",
  "7:10 AM Stretching (30 min) and neck stretch",
  "7:40 AM Red light therapy mask",
  "7:55 AM Cold plunge",
  SHOWER_MON_THU,
  "8:30 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
];

/** Timed Friday morning on the Weekly schedule (display only; no alarms). */
export const FRIDAY_MORNING = [
  "6:00 AM Wake up, pray, pray for others, morning drink: water with lime + creatine (aminos optional), no food",
  "6:10 AM Get dressed and ready",
  "6:30 AM Leave for the run (about a 30 min drive)",
  "7:00 AM Sunrise run (Friday run spot: Key Biscayne or Miami Beach, your pick)",
  "7:30 AM Drive home",
  "8:00 AM Peptides and morning supplements",
  "8:05 AM Cold plunge",
  "8:15 AM Shower",
  "8:35 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:30 AM 1 page of Bible, then 20 min quiet time",
  "9:55 AM Stretching (30 min) and neck stretch",
  "10:25 AM Red light therapy mask",
  "10:45 AM Trading profits payday",
];

/** Monday-Thursday morning, with the Monday weigh-in note on the shower line. */
export function weekdayMorning(weekday: number): string[] {
  if (weekday === 5) return [...FRIDAY_MORNING];
  if (weekday >= 1 && weekday <= 4) {
    return WEEKDAY_MORNING_MON_THU.map((line) => (weekday === 1 && line === SHOWER_MON_THU ? MONDAY_SHOWER : line));
  }
  return [];
}

/**
 * The approved weekly layout for one weekday. Workouts rotate by completion, so the gym slot is
 * "Next workout in rotation" (named from `next`), never a hard-assigned day.
 * Monday-Friday mornings are a timed timeline (display text only). Weekends stay untimed.
 */
export function dayPlan(data: AppData, weekday: number, next: Workout | null, strongman?: Workout): DayPlan {
  const weekdayWork = weekday >= 1 && weekday <= 5;
  const morning: string[] = weekdayMorning(weekday);
  const afternoon: string[] = [];
  const evening: string[] = [];
  if (weekday === 6) morning.push("Grounding outdoors: nature");
  if (weekday === 0) morning.push("Church");
  // Weekends only: keep the existing untimed weigh-in line. Monday already has it on the 8:05 shower line.
  if ((weekday === 0 || weekday === 6) && weekday === data.settings.weighInWeekday) {
    morning.push("Weigh-in, body fat and BMI log");
  }
  if (weekdayWork) afternoon.push(`Next workout in rotation${next ? `: ${next.name}, ${next.focus}` : ""}`);
  if (weekday === 6) afternoon.push(`Optional: ${strongman ? `${strongman.name}, ${strongman.focus}` : "Day 6 Strongman"}`);
  if (weekday === 0) afternoon.push("Rest day");
  // Friday's run lives on the morning timeline; Mon/Wed afternoon Run is unchanged. Friday still counts as a run day.
  if (data.settings.runDays.includes(weekday) && weekday !== 5) afternoon.push("Run");
  if (weekdayWork) afternoon.push("Breakup Lounge work");
  if (weekday >= 1 && weekday <= 4) evening.push("Learn 1 new dictionary word");
  if (weekday === 0) evening.push("Weekly reflection (journal entry)");
  if (weekday === 5 || weekday === 6) evening.push("Free");
  return { weekday, morning, afternoon, evening };
}

/** Plans for Sun..Sat. `from` is the date used to pick the next workout in the rotation. */
export function weekPlan(data: AppData, from: string): DayPlan[] {
  const next = suggestWorkout(data.workouts, data.days, from);
  const strongman = data.workouts.find((w) => w.id === "w6");
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => dayPlan(data, wd, next, strongman));
}
