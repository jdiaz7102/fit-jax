import { addDays, fromKey, toKey } from "./dates";
import type { AppData, DayLog, LifeItem } from "./types";
import type { DayStatus } from "./completion";

/** Start (YYYY-MM-DD) of the calendar week containing `date`, matching the calendar's week start. */
export function calendarWeekStart(date: string, weekStartsOn: 0 | 1): string {
  const d = fromKey(date);
  const diff = (d.getDay() - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return toKey(d);
}

export function activeLifeItems(data: AppData, date?: string) {
  return data.lifeItems.filter((i) => i.active && (date === undefined || lifeItemApplies(data, i, date)));
}

/**
 * Does a checklist item apply on `date`? Weekday-limited items (days) only count on those weekdays;
 * 90 Day Reset items start on the reset start date. Past check-offs are never removed, they just
 * stop being displayed/counted on days the item doesn't apply.
 */
export function lifeItemApplies(data: AppData, item: LifeItem, date: string): boolean {
  if (item.days && item.days.length && !item.days.includes(fromKey(date).getDay())) return false;
  if (item.reset && date < data.settings.resetStart) return false;
  return true;
}

export function isRunDay(data: AppData, date: string): boolean {
  return data.settings.runDays.includes(fromKey(date).getDay());
}

/** Runs logged in the calendar week containing `date`. */
export function runsThisWeek(data: AppData, date: string): number {
  const start = calendarWeekStart(date, data.settings.weekStartsOn);
  let n = 0;
  for (let i = 0; i < 7; i++) if (data.days[addDays(start, i)]?.run) n++;
  return n;
}

export function monthKey(date: string): string {
  return date.slice(0, 7);
}

/** Laser facial: the scheduled day for that date's month. */
export function laserDate(data: AppData, date: string): string {
  return `${monthKey(date)}-${String(data.settings.laserDay).padStart(2, "0")}`;
}

export function laserDoneOn(data: AppData, date: string): string | undefined {
  return data.laserDone[monthKey(date)];
}

/**
 * Laser facial row shows on the chosen day of the month and stays visible on later days
 * until it's checked that month; once checked it shows (checked) only on the day it was checked.
 */
export function laserVisible(data: AppData, date: string): boolean {
  if (date < laserDate(data, date)) return false;
  const done = laserDoneOn(data, date);
  return !done || done === date;
}

export interface LifeSummary {
  done: number;
  total: number;
  pct: number;
  status: DayStatus;
}

/**
 * Daily Life completion (drives calendar colour + home progress).
 * Counts the active checklist items, plus Running only on scheduled run days.
 * Laser facial (monthly) never counts.
 */
export const WINNING_ID = "l-winning";

/** A Winning Streak day counts when the line is non-empty (whitespace-only does not count). */
export function winningEntries(day: DayLog | undefined): string[] {
  if (day?.winningNotes && day.winningNotes.length) return day.winningNotes;
  if (typeof day?.winningNote === "string") return [day.winningNote];
  return [];
}

export function winningFilled(day: DayLog | undefined): boolean {
  return winningEntries(day).some((s) => s.trim().length > 0);
}

export function lifeItemDone(day: DayLog | undefined, item: LifeItem): boolean {
  if (item.id === WINNING_ID) return winningFilled(day);
  if (item.id === "l-gym") return !!(day?.gymDone || day?.runDone || day?.life?.["l-gym"]);
  return !!day?.life?.[item.id];
}

/**
 * Consecutive Winning Streak entries ending today (or yesterday if today's line is still empty).
 */
export function winningStreak(data: AppData, today: string): number {
  let d = today;
  if (!winningFilled(data.days[d])) d = addDays(d, -1);
  let n = 0;
  while (n < 3650 && winningFilled(data.days[d])) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

export function lifeSummary(data: AppData, day: DayLog | undefined, date: string): LifeSummary {
  const items = activeLifeItems(data, date);
  const total = items.length;
  const done = items.filter((i) => lifeItemDone(day, i)).length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  let status: DayStatus = "empty";
  if (total && done === total) status = "complete";
  else if (day?.workout?.kind === "rest" && done < total && done === 0) status = "rest";
  else if (done > 0) status = "partial";
  return { done, total, pct, status };
}

/** Consecutive fully complete days ending today (or yesterday if today isn't finished yet). */
export function lifeStreak(data: AppData, today: string): number {
  let d = today;
  if (lifeSummary(data, data.days[d], d).status !== "complete") d = addDays(d, -1);
  let n = 0;
  while (n < 3650 && lifeSummary(data, data.days[d], d).status === "complete") {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
