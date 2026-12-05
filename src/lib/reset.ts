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

/** First five timed lines on every day's morning, including weekends. */
export const WAKE_LINE = "7:00 AM Wake up, wash face and brush teeth";
export const PRAY_LINE = "7:05 AM Pray (5 min minimum), pray for others";
export const SUPPS_LINE = "7:10 AM Morning supplements (including Adderall and Armour Thyroid)";
export const VERSE_LINE = "7:15 AM Bible verse for the day";
export const MIRRORING_LINE = "7:20 AM Mirroring (5 min minimum): look in the mirror, affirmations, talk to yourself, stand in the Superman position";
export const OPENING_LINES = [WAKE_LINE, PRAY_LINE, SUPPS_LINE, VERSE_LINE, MIRRORING_LINE];

const SHOWER_MON_WED = "8:20 AM Shower";
export const MONDAY_SHOWER = "8:20 AM Shower (Monday: weigh-in, body fat and BMI log first)";

/** Monday-Wednesday morning. */
export const WEEKDAY_MORNING_MON_WED = [
  ...OPENING_LINES,
  "7:25 AM 1 page of Bible",
  "7:35 AM Peptides",
  "7:40 AM Stretching (30 min) and neck stretch",
  "8:10 AM Cold plunge",
  SHOWER_MON_WED,
  "8:40 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
  "11:00 AM Red light therapy mask",
];

/** Thursday morning: no cold plunge, shower at 8:10 AM. */
export const WEEKDAY_MORNING_THU = [
  ...OPENING_LINES,
  "7:25 AM 1 page of Bible",
  "7:35 AM Peptides",
  "7:40 AM Stretching (30 min) and neck stretch",
  "8:10 AM Shower",
  "8:40 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
  "11:00 AM Red light therapy mask",
];

export const FRIDAY_AFTER_RUN = [
  "Rinse off, breakfast at a spot near the beach (no time limit)",
  "Anytime Friday: Trading profits payday",
];

export const FRIDAY_MORNING = [
  ...OPENING_LINES,
  "7:25 AM Morning drink (water with lemon or lime + creatine, aminos optional, no food), get dressed and ready",
  "7:40 AM Leave for the beach (about a 30 min drive)",
  "8:10 AM Run at Key Biscayne or Miami Beach, your pick",
  ...FRIDAY_AFTER_RUN,
];

export const WEEKEND_HOME_BREAKFAST = "Then: Home, make a nice breakfast and eat (pray before I eat)";
export const REST_OF_DAY_BUL = "Rest of the day: Breakup Lounge work (no end time)";
export const OPTIONAL_OFFSITE = "Optional: work off-site instead of home: the Doral place, a Starbucks or similar study spot, or Office Edge. Bring the computer and two screens.";
export const QUIET_TIME_BEFORE_BED = "8:30 PM Before bed: Quiet time (15 min). Turn everything off, sit on the couch or wherever, phone on Do Not Disturb or off, and decompress from the day.";
export const QUIET_TIME_BEFORE_BED_WEEKEND = "Before bed: Quiet time (15 min, flexible timing). Turn everything off, sit on the couch or wherever, phone on Do Not Disturb or off, and decompress from the day.";

export const SATURDAY_MORNING = [
  ...OPENING_LINES,
  "Run at the beach, Amelia Earhart Park or Peacock Park (your pick, no time crunch)",
  "Cold plunge (after the run)",
  WEEKEND_HOME_BREAKFAST,
];

export const SUNDAY_MORNING = [
  ...OPENING_LINES,
  "Run at the beach, Amelia Earhart Park or Peacock Park (your pick, no time crunch)",
  WEEKEND_HOME_BREAKFAST,
  "Church",
];

export const WEEKEND_AFTERNOON = [REST_OF_DAY_BUL, OPTIONAL_OFFSITE];

/** Morning timeline for one weekday. Independent of the reset start date or Start today. */
export function weekdayMorning(weekday: number): string[] {
  if (weekday === 0) return [...SUNDAY_MORNING];
  if (weekday === 5) return [...FRIDAY_MORNING];
  if (weekday === 6) return [...SATURDAY_MORNING];
  if (weekday === 4) return [...WEEKDAY_MORNING_THU];
  if (weekday >= 1 && weekday <= 3) {
    return WEEKDAY_MORNING_MON_WED.map((line) => (weekday === 1 && line === SHOWER_MON_WED ? MONDAY_SHOWER : line));
  }
  return [];
}

/**
 * The approved weekly layout for one weekday. Workouts rotate by completion, so the gym slot is
 * "Next workout in rotation" (named from `next`), never a hard-assigned day.
 * Morning timelines are display text only and do not change with the reset start date.
 */
export function dayPlan(data: AppData, weekday: number, next: Workout | null): DayPlan {
  const morning: string[] = weekdayMorning(weekday);
  const afternoon: string[] = [];
  const evening: string[] = [];
  // Weekends only: keep the existing untimed weigh-in line. Monday already has it on the shower line.
  if ((weekday === 0 || weekday === 6) && weekday === data.settings.weighInWeekday) {
    morning.push("Weigh-in, body fat and BMI log");
  }
  if (weekday >= 1 && weekday <= 4) afternoon.push(`Next workout in rotation${next ? `: ${next.name}, ${next.focus}` : ""}`);
  // Friday's run is on the morning timeline; Mon/Wed afternoon Run is unchanged. Friday still counts as a run day.
  if (data.settings.runDays.includes(weekday) && weekday !== 5) afternoon.push("Run");
  if (weekday >= 1 && weekday <= 4) afternoon.push("Breakup Lounge work");
  if (weekday === 5) afternoon.push("Rest of the day: Breakup Lounge work (no end time)");
  if (weekday === 0 || weekday === 6) afternoon.push(...WEEKEND_AFTERNOON);
  if (weekday >= 1 && weekday <= 4) evening.push("Learn 1 new dictionary word");
  if (weekday === 0) evening.push("Weekly reflection (journal entry)");
  evening.push(weekday === 0 || weekday === 6 ? QUIET_TIME_BEFORE_BED_WEEKEND : QUIET_TIME_BEFORE_BED);
  return { weekday, morning, afternoon, evening };
}

/** Plans for Sun..Sat. `from` is the date used to pick the next workout in the rotation. */
export function weekPlan(data: AppData, from: string): DayPlan[] {
  const next = suggestWorkout(data.workouts, data.days, from);
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => dayPlan(data, wd, next));
}
