import { addDays, dateOfWeekday, fromKey, weekStart } from "./dates";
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

/** Standing reminders shown every day under MORNING and NIGHT. Display text only — no notifications. */
export const RESET_REMINDERS = ["Pray before you eat (every time you eat)", "Be aware of your posture"];

/** Unnumbered extras under NIGHT. Not counted in progress. */
export interface AdditionalItem { id: string; label: string; }
export const ADDITIONAL_ITEMS: AdditionalItem[] = [
  { id: "a-pickleball", label: "Pickleball" },
  { id: "a-sports", label: "Sports" },
  { id: "a-run", label: "Run" },
  { id: "a-scenic-walk", label: "Scenic walk" },
  { id: "a-chill", label: "Chill" },
];

/** A tappable schedule row. Times appear only inside the label text, never in a separate column. */
export interface PlanItem {
  id: string;
  label: string;
  /** Extra line under the label (e.g. the Mon/Wed run note). */
  sub?: string;
  kind?: "workout" | "reflection";
}

export interface DayPlan {
  weekday: number;
  /** Calendar date this plan is for, when known (the week that contains `from`). */
  date?: string;
  morning: PlanItem[];
  night: PlanItem[];
  /** Next workout in rotation, used by the Mon–Thu morning workout slot. */
  workout: Workout | null;
}

const WD = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const weekdayName = (n: number) => WD[n];

export const WAKE_ITEM: PlanItem = { id: "s-wake", label: "Wake up at 7" };
export const WASH_ITEM: PlanItem = { id: "s-wash", label: "Wash up" };
export const PRAY_ITEM: PlanItem = { id: "s-pray", label: "Pray" };
export const SUPPS_ITEM: PlanItem = { id: "s-supps", label: "Take your supplements, with Adderall, Armour Thyroid, peptides, and creatine" };
export const VERSE_ITEM: PlanItem = { id: "s-verse", label: "Read Bible verse for the day" };
export const MIRRORING_ITEM: PlanItem = { id: "s-mirroring", label: "Mirroring" };

/** Morning items 1–6 on every day, including weekends. */
export const OPENING_ITEMS: PlanItem[] = [WAKE_ITEM, WASH_ITEM, PRAY_ITEM, SUPPS_ITEM, VERSE_ITEM, MIRRORING_ITEM];
export const OPENING_LINES = OPENING_ITEMS.map((i) => i.label);
export const WAKE_LINE = WAKE_ITEM.label;
export const MIRRORING_LINE = MIRRORING_ITEM.label;

export const MONDAY_SHOWER = "Shower";
export const BODY_CHECKIN_LABEL = "Weekly body check-in: weigh-in, BMI, measurements, progress photo";
export const BODY_CHECKIN_NOTE = "Track weight from 160 toward 125-130 lb.";
export const BODY_CHECKIN_ITEM: PlanItem = { id: "s-body-checkin", label: BODY_CHECKIN_LABEL, sub: BODY_CHECKIN_NOTE };

/** Opening items, with the weekly body check-in inserted after supplements on the weigh-in weekday. */
export function openingItems(data: AppData, weekday: number): PlanItem[] {
  if (weekday !== data.settings.weighInWeekday) return OPENING_ITEMS.map((i) => ({ ...i }));
  const items = OPENING_ITEMS.map((i) => ({ ...i }));
  items.splice(4, 0, { ...BODY_CHECKIN_ITEM });
  return items;
}
export const TRADING_LABEL = "Sit down for charts and trade, hard stop";
export const PAY_SELF_LABEL = "Pay self";
export const PAY_SELF_ITEM: PlanItem = { id: "s-payday", label: PAY_SELF_LABEL };
export const RUN_SUBLINE = "A run is also on today; it counts toward the weekly run goal.";
export const BUL_REST = "Breakup Lounge work, rest of the day";
export const BUL_WITH_OFFSITE =
  "Breakup Lounge work, rest of the day (optional off-site: the Doral place, a Starbucks or Office Edge with the computer and two screens)";
export const WEEKEND_RUN = "Run outdoors";
export const FACE_LASER_LABEL = "Face laser (every 6 weeks)";
export const FACE_LASER_ITEM: PlanItem = { id: "s-laser", label: FACE_LASER_LABEL };
export const NECK_ITEM: PlanItem = { id: "s-neck", label: "Neck work (10 min)" };
export const EXFOLIATE_ITEM: PlanItem = { id: "s-exfoliate", label: "Exfoliate feet" };
export const DICT_ITEM_LABEL = "Dictionary word of the week (learn it; pick a fresh word Monday)";
export const DICT_ITEM: PlanItem = { id: "s-dict", label: DICT_ITEM_LABEL };

export const NIGHT_PEPTIDES_LABEL = "Take night peptides (empty stomach)";
export const QUIET_TIME_NIGHT_LABEL = "Thirty minutes of quiet time / red light mask";
export const QUIET_TIME_MON_THU_NIGHT_LABEL = QUIET_TIME_NIGHT_LABEL;
export const BOOK_ITEM_LABEL = "Read one chapter of a physical book";
export const NIGHT_PEPTIDES_ITEM: PlanItem = { id: "s-night-pep", label: NIGHT_PEPTIDES_LABEL };
export const QUIET_TIME_NIGHT: PlanItem = { id: "s-quiet", label: QUIET_TIME_NIGHT_LABEL };
export const QUIET_TIME_MON_THU_NIGHT: PlanItem = { id: "s-quiet", label: QUIET_TIME_MON_THU_NIGHT_LABEL };
export const BOOK_ITEM: PlanItem = { id: "s-book", label: BOOK_ITEM_LABEL };
export const SLEEP_ITEM: PlanItem = { id: "s-sleep", label: "Sleep" };
export const REFLECTION_ITEM: PlanItem = { id: "s-reflection", label: "Weekly reflection", kind: "reflection" };

/** Night checklist every day (peptides, book, quiet time, sleep). Sunday prepends Weekly reflection. */
export const NIGHT_ITEMS: PlanItem[] = [NIGHT_PEPTIDES_ITEM, BOOK_ITEM, QUIET_TIME_MON_THU_NIGHT, SLEEP_ITEM];
/** @deprecated Alias kept for existing tests — same as NIGHT_ITEMS. */
export const NIGHT_ITEMS_MON_THU: PlanItem[] = NIGHT_ITEMS;
export const SUNDAY_NIGHT_ITEMS: PlanItem[] = [REFLECTION_ITEM, ...NIGHT_ITEMS];

export const OPTIONAL_OFFSITE =
  "Optional: work off-site instead of home: the Doral place, a Starbucks or similar study spot, or Office Edge. Bring the computer and two screens.";
export const REST_OF_DAY_BUL = BUL_REST;
export const WEEKEND_HOME_BREAKFAST = "Nice breakfast";

/** Anchor Sunday for the 6-week Face laser cadence. Independent of the reset start. */
export const FACE_LASER_ANCHOR = "2026-12-06";
export const FACE_LASER_INTERVAL_DAYS = 42;

/** True when `date` is a Sunday and (date - 2026-12-06) is a non-negative multiple of 42 days. */
export function isFaceLaserSunday(date: string): boolean {
  const [y, m, d] = date.split("-").map(Number);
  const [ay, am, ad] = FACE_LASER_ANCHOR.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getDay() !== 0) return false;
  const diff = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(ay, am - 1, ad)) / 86_400_000);
  return diff >= 0 && diff % FACE_LASER_INTERVAL_DAYS === 0;
}

/** Monday date (YYYY-MM-DD) that keys the Word of the week for `date`. */
export function wordOfWeekKey(date: string): string {
  return weekStart(date);
}

/** Inline line for the current week's word, or null if none is set. */
export function wordOfWeekLine(data: AppData, date?: string): string | undefined {
  if (!date) return undefined;
  const entry = data.wordOfWeek?.[wordOfWeekKey(date)];
  const word = entry?.word?.trim();
  if (!word) return undefined;
  const meaning = entry.meaning?.trim();
  return meaning ? `Word of the week: ${word} — ${meaning}` : `Word of the week: ${word}`;
}

export function nextUncheckedIndex(items: PlanItem[], checks: Record<string, boolean> | undefined): number {
  return items.findIndex((it) => !checks?.[it.id]);
}

/** First unchecked item in morning, then night. -1 if everything is checked. */
export function nextUncheckedSlot(
  plan: Pick<DayPlan, "morning" | "night">,
  checks: Record<string, boolean> | undefined,
): { slot: "morning" | "night"; index: number } | null {
  const m = nextUncheckedIndex(plan.morning, checks);
  if (m >= 0) return { slot: "morning", index: m };
  const n = nextUncheckedIndex(plan.night, checks);
  if (n >= 0) return { slot: "night", index: n };
  return null;
}

function workoutMorningItem(data: AppData, weekday: number, next: Workout | null): PlanItem {
  const name = next ? `: ${next.name}, ${next.focus}` : "";
  const run = data.settings.runDays.includes(weekday) && weekday !== 5;
  return {
    id: "s-workout",
    label: `Work out, no rush${name}`,
    kind: "workout",
    ...(run ? { sub: RUN_SUBLINE } : {}),
  };
}


function withWordSub(item: PlanItem, data: AppData, date?: string): PlanItem {
  const sub = wordOfWeekLine(data, date);
  return sub ? { ...item, sub } : { ...item };
}
function monThuMorning(data: AppData, weekday: number, next: Workout | null, date?: string): PlanItem[] {
  const items: PlanItem[] = [
    ...openingItems(data, weekday),
    { id: "s-bible-page", label: "1 page of Bible" },
    { id: "s-stretch", label: "Stretch (30 min)" },
  ];
  if (weekday >= 1 && weekday <= 3) items.push({ id: "s-cold", label: "Cold plunge" });
  items.push(
    { id: "s-shower", label: "Shower" },
    { id: "s-breakfast", label: "Make breakfast" },
    { id: "s-coffee", label: "Make coffee" },
    { id: "s-trading", label: TRADING_LABEL },
    ...(weekday === 4 ? [PAY_SELF_ITEM] : []),
    { id: "s-gym-dress", label: "Get dressed and head to the gym" },
    workoutMorningItem(data, weekday, next),
    NECK_ITEM,
    EXFOLIATE_ITEM,
    { id: "s-cook", label: "Come home, cook and eat" },
    withWordSub({ ...DICT_ITEM }, data, date),
    withWordSub({ id: "s-bul", label: BUL_REST }, data, date),
  );
  return items;
}

function fridayMorning(data: AppData, weekday: number, date?: string): PlanItem[] {
  return [
    ...openingItems(data, weekday),
    { id: "s-drink", label: "Lime or lemon water (aminos optional, no food)" },
    { id: "s-beach-run", label: "Beach run" },
    NECK_ITEM,
    EXFOLIATE_ITEM,
    { id: "s-beach-breakfast", label: "Breakfast date" },
    withWordSub({ id: "s-bul", label: BUL_REST }, data, date),
  ];
}

function saturdayMorning(data: AppData, weekday: number, date?: string): PlanItem[] {
  const items: PlanItem[] = [
    ...openingItems(data, weekday),
    { id: "s-run", label: WEEKEND_RUN },
    { id: "s-cold", label: "Cold plunge after the run" },
    NECK_ITEM,
    EXFOLIATE_ITEM,
    { id: "s-home-breakfast", label: "Cook and eat" },
    withWordSub({ id: "s-bul", label: BUL_WITH_OFFSITE }, data, date),
  ];
  return items;
}

function sundayMorning(data: AppData, weekday: number, date?: string): PlanItem[] {
  const items: PlanItem[] = [
    ...openingItems(data, weekday),
    { id: "s-run", label: WEEKEND_RUN },
    NECK_ITEM,
    { id: "s-exfoliate", label: "Exfoliate feet", sub: "once you're back home" },
    { id: "s-home-breakfast", label: WEEKEND_HOME_BREAKFAST },
    { id: "s-church", label: "Church" },
  ];
  if (date && isFaceLaserSunday(date)) items.push(FACE_LASER_ITEM);
  items.push(withWordSub({ id: "s-bul", label: BUL_WITH_OFFSITE }, data, date));
  return items;
}

/**
 * The approved weekly layout for one weekday. Workouts rotate by completion, so the gym slot is
 * named from `next`. Timelines do not change with the reset start date.
 * Pass `date` so 6-week Face laser Sundays can resolve; weekPlan always provides it.
 */
export function dayPlan(data: AppData, weekday: number, next: Workout | null, date?: string): DayPlan {
  const workout = next;
  if (weekday >= 1 && weekday <= 4) {
    return { weekday, date, morning: monThuMorning(data, weekday, next, date), night: [...NIGHT_ITEMS], workout };
  }
  if (weekday === 5) return { weekday, date, morning: fridayMorning(data, weekday, date), night: [...NIGHT_ITEMS], workout };
  if (weekday === 6) return { weekday, date, morning: saturdayMorning(data, weekday, date), night: [...NIGHT_ITEMS], workout };
  return { weekday, date, morning: sundayMorning(data, weekday, date), night: [...SUNDAY_NIGHT_ITEMS], workout };
}

/** Plans for Sun..Sat. `from` is the date used to pick the next workout and the week’s calendar dates. */
export function weekPlan(data: AppData, from: string): DayPlan[] {
  const next = suggestWorkout(data.workouts, data.days, from);
  const weekStartsOn = data.settings.weekStartsOn;
  return [0, 1, 2, 3, 4, 5, 6].map((wd) => {
    const date = dateOfWeekday(from, wd, weekStartsOn);
    return dayPlan(data, wd, next, date);
  });
}

export const labels = (items: PlanItem[]) => items.map((i) => i.label);
