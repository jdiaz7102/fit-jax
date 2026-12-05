import { addDays, fromKey, shortDate } from "./dates";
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

/** Reset day (1-based) when Early mornings begin. Days 1-14 are Sleep-in weeks. */
export const EARLY_MORNING_DAY = 15;

export type MorningPhase = 1 | 2;
export interface MorningPhaseInfo {
  phase: MorningPhase;
  name: "Sleep-in weeks" | "Early mornings";
  phase2Date: string;
  note: string;
}

/** Which weekday-morning phase applies on `date`, based on the reset start date. */
export function morningPhase(data: AppData, date: string): MorningPhaseInfo {
  const st = resetStatus(data, date);
  const phase2Date = resetDate(data, EARLY_MORNING_DAY);
  const phase: MorningPhase = st.state === "before" || (st.state === "active" && st.day < EARLY_MORNING_DAY) ? 1 : 2;
  const name = phase === 1 ? "Sleep-in weeks" : "Early mornings";
  const phase2Label = `Day ${EARLY_MORNING_DAY}, ${shortDate(phase2Date)}`;
  let note: string;
  if (st.state === "before") {
    note = `The reset starts ${shortDate(data.settings.resetStart)}. Sleep-in weeks run Days 1 to 14. Early mornings start on ${phase2Label}.`;
  } else if (phase === 1) {
    note = `Days 1 to 14. Early mornings start on ${phase2Label}.`;
  } else {
    note = `Day ${EARLY_MORNING_DAY} onward, since ${shortDate(phase2Date)}.`;
  }
  return { phase, name, phase2Date, note };
}

const SHOWER_MON_WED_EARLY = "8:05 AM Shower";
export const MONDAY_SHOWER_EARLY = "8:05 AM Shower (Monday: weigh-in, body fat and BMI log first, before the shower)";
const SHOWER_MON_WED_SLEEP = "8:20 AM Shower";
export const MONDAY_SHOWER_SLEEP = "8:20 AM Shower (Monday: weigh-in, body fat and BMI log first)";

/** Phase 2 (Early mornings) Monday-Wednesday, 6:30 start. */
export const WEEKDAY_MORNING_MON_WED_EARLY = [
  "6:30 AM Wake up, pray, pray for others",
  "6:40 AM 1 page of Bible, then 20 min quiet time",
  "7:05 AM Peptides and morning supplements",
  "7:10 AM Stretching (30 min) and neck stretch",
  "7:40 AM Red light therapy mask",
  "7:55 AM Cold plunge",
  SHOWER_MON_WED_EARLY,
  "8:30 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
];

/** Phase 2 Thursday: no cold plunge, shower at 7:55 AM. */
export const WEEKDAY_MORNING_THU_EARLY = [
  "6:30 AM Wake up, pray, pray for others",
  "6:40 AM 1 page of Bible, then 20 min quiet time",
  "7:05 AM Peptides and morning supplements",
  "7:10 AM Stretching (30 min) and neck stretch",
  "7:40 AM Red light therapy mask",
  "7:55 AM Shower",
  "8:30 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
];

/** Phase 2 Friday, 6:00 start. */
export const FRIDAY_AFTER_RUN = [
  "After the run: Rinse off, back to the car, grab your stuff",
  "Then: Drive home, make a nice breakfast and eat (pray before I eat)",
  "Anytime Friday: Trading profits payday",
];

export const WEEKEND_WAKE = "Wake up naturally, at peace (alarm 8:00 AM at the latest); pray, pray for others";
export const WEEKEND_HOME_BREAKFAST = "Then: Home, make a nice breakfast and eat (pray before I eat)";
export const REST_OF_DAY_BUL = "Rest of the day: Breakup Lounge work (no end time)";
export const OPTIONAL_OFFSITE = "Optional: work off-site instead of home: the Doral place, a Starbucks or similar study spot, or Office Edge. Bring the computer and two screens.";

export const SATURDAY_MORNING = [
  WEEKEND_WAKE,
  "Run at a park of your choice: the beach, Amelia Earhart Park or Peacock Park, no time crunch (counts as grounding outdoors)",
  "Cold plunge (after the run)",
  WEEKEND_HOME_BREAKFAST,
];

export const SUNDAY_MORNING = [
  WEEKEND_WAKE,
  "Run at a park of your choice: the beach, Amelia Earhart Park or Peacock Park, no time crunch",
  WEEKEND_HOME_BREAKFAST,
  "Church",
];

export const WEEKEND_AFTERNOON = [REST_OF_DAY_BUL, OPTIONAL_OFFSITE];

export const FRIDAY_MORNING_EARLY = [
  "6:00 AM Wake up, pray, pray for others, morning drink: water with lemon or lime + creatine (aminos optional), no food",
  "6:10 AM Get dressed and ready",
  "6:30 AM Leave for the beach (about a 30 min drive)",
  "7:00 AM Run (Friday run spot: Key Biscayne or Miami Beach, your pick). Wrap between 7 and 8; 8 to 9 is optional. Done by 9:00 at the latest",
  ...FRIDAY_AFTER_RUN,
];

/** Phase 1 (Sleep-in weeks) Monday-Wednesday, 7:30 start. */
export const WEEKDAY_MORNING_MON_WED_SLEEP = [
  "7:30 AM Wake up, pray, pray for others",
  "7:40 AM 1 page of Bible, then 20 min quiet time",
  "8:05 AM Peptides and morning supplements",
  "8:10 AM Cold plunge",
  SHOWER_MON_WED_SLEEP,
  "8:40 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
  "11:00 AM Stretching (30 min) and neck stretch",
  "11:30 AM Red light therapy mask",
];

/** Phase 1 Thursday: no cold plunge, shower at 8:10 AM. */
export const WEEKDAY_MORNING_THU_SLEEP = [
  "7:30 AM Wake up, pray, pray for others",
  "7:40 AM 1 page of Bible, then 20 min quiet time",
  "8:05 AM Peptides and morning supplements",
  "8:10 AM Shower",
  "8:40 AM Make breakfast",
  "9:00 AM Breakfast (pray before I eat)",
  "9:00 to 11:00 AM Day trading, done by 11",
  "11:00 AM Stretching (30 min) and neck stretch",
  "11:30 AM Red light therapy mask",
];

/** Phase 1 Friday, 7:30 start. */
export const FRIDAY_MORNING_SLEEP = [
  "7:30 AM Wake up, pray, pray for others, morning drink: water with lemon or lime + creatine (aminos optional), no food",
  "7:40 AM Get dressed and ready",
  "8:00 AM Leave for the beach (about a 30 min drive)",
  "8:30 AM Run (Friday run spot: Key Biscayne or Miami Beach, your pick), done by 10:30 at the latest",
  ...FRIDAY_AFTER_RUN,
];

/** Weekday morning timeline for a phase. Monday gets the weigh-in shower note. */
export function weekdayMorning(weekday: number, phase: MorningPhase = 2): string[] {
  if (phase === 1) {
    if (weekday === 5) return [...FRIDAY_MORNING_SLEEP];
    if (weekday === 4) return [...WEEKDAY_MORNING_THU_SLEEP];
    if (weekday >= 1 && weekday <= 3) {
      return WEEKDAY_MORNING_MON_WED_SLEEP.map((line) => (weekday === 1 && line === SHOWER_MON_WED_SLEEP ? MONDAY_SHOWER_SLEEP : line));
    }
    return [];
  }
  if (weekday === 5) return [...FRIDAY_MORNING_EARLY];
  if (weekday === 4) return [...WEEKDAY_MORNING_THU_EARLY];
  if (weekday >= 1 && weekday <= 3) {
    return WEEKDAY_MORNING_MON_WED_EARLY.map((line) => (weekday === 1 && line === SHOWER_MON_WED_EARLY ? MONDAY_SHOWER_EARLY : line));
  }
  return [];
}

/**
 * The approved weekly layout for one weekday. Workouts rotate by completion, so the gym slot is
 * "Next workout in rotation" (named from `next`), never a hard-assigned day.
 * Monday-Friday mornings are a timed timeline for the current phase (display text only).
 * Weekend mornings and afternoons are the same in both phases (display text only).
 */
export function dayPlan(data: AppData, weekday: number, next: Workout | null, _strongman?: Workout, phase: MorningPhase = 2): DayPlan {
  const morning: string[] = weekdayMorning(weekday, phase);
  const afternoon: string[] = [];
  const evening: string[] = [];
  if (weekday === 6) morning.push(...SATURDAY_MORNING);
  if (weekday === 0) morning.push(...SUNDAY_MORNING);
  // Weekends only: keep the existing untimed weigh-in line. Monday already has it on the shower line.
  if ((weekday === 0 || weekday === 6) && weekday === data.settings.weighInWeekday) {
    morning.push("Weigh-in, body fat and BMI log");
  }
  // Friday and weekends have no gym slot: Breakup Lounge is the rest of the day.
  if (weekday >= 1 && weekday <= 4) afternoon.push(`Next workout in rotation${next ? `: ${next.name}, ${next.focus}` : ""}`);
  // Friday's run lives on the morning timeline; Mon/Wed afternoon Run is unchanged. Friday still counts as a run day.
  if (data.settings.runDays.includes(weekday) && weekday !== 5) afternoon.push("Run");
  if (weekday >= 1 && weekday <= 4) afternoon.push("Breakup Lounge work");
  if (weekday === 5) afternoon.push("Rest of the day: Breakup Lounge work (no end time)");
  if (weekday === 0 || weekday === 6) afternoon.push(...WEEKEND_AFTERNOON);
  if (weekday >= 1 && weekday <= 4) evening.push("Learn 1 new dictionary word");
  if (weekday === 0) evening.push("Weekly reflection (journal entry)");
  if (weekday === 5) evening.push("Free");
  return { weekday, morning, afternoon, evening };
}

/** Plans for Sun..Sat. `from` is the date used to pick the next workout in the rotation. */
export function weekPlan(data: AppData, from: string): DayPlan[] {
  const next = suggestWorkout(data.workouts, data.days, from);
  const strongman = data.workouts.find((w) => w.id === "w6");
  const phase = morningPhase(data, from).phase;
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => dayPlan(data, wd, next, strongman, phase));
}
