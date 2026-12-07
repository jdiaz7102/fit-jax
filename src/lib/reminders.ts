import { LEMON_WATER_LABEL } from "./defaults";
import { hydrationGoalMet } from "./completion";
import type { AppData, PeptideGroup, Reminder } from "./types";
import { peptideGroup } from "./peptides";
import { laserDoneOn, laserVisible } from "./life";

export function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function formatTime(hhmm: string): string {
  const [h, m] = hhmm.split(":").map(Number);
  const ap = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${ap}`;
}

/** Is this reminder category switched on (and not suppressed for today)? */
export function reminderActive(data: AppData, r: Reminder, date: string): boolean {
  const s = data.settings;
  if (!s.notificationsEnabled || !r.enabled) return false;
  if (r.kind === "hydration") {
    if (!s.hydrationRemindersEnabled) return false;
    // Stop hydration reminders once the day's water goal is reached.
    if (hydrationGoalMet(data, data.days[date])) return false;
  }
  if (r.kind === "meal" && !s.mealRemindersEnabled) return false;
  if (r.kind === "supplement" && !s.supplementRemindersEnabled) return false;
  return true;
}

/**
 * Reminders due between (lastCheckMin, nowMin] today. Used by the in-app scheduler,
 * which checks every 30s while JaxFit is open.
 */
export function dueReminders(data: AppData, date: string, lastCheckMin: number, nowMin: number): Reminder[] {
  return data.reminders
    .filter((r) => {
      const t = minutesOf(r.time);
      return t > lastCheckMin && t <= nowMin;
    })
    .filter((r) => reminderActive(data, r, date));
}

export function nextReminder(data: AppData, date: string, nowMin: number): Reminder | null {
  return (
    data.reminders
      .filter((r) => minutesOf(r.time) > nowMin && reminderActive(data, r, date))
      .sort((a, b) => minutesOf(a.time) - minutesOf(b.time))[0] ?? null
  );
}

/** Default hydration reminder copy (notification body). Label stays "Water break — 10 oz". */
export const WATER_BREAK_LABEL = "Water break — 10 oz";
export const WATER_BREAK_TEXT = "Time to drink your 10 ounces of water";
export const LEMON_WATER_TEXT = "Time to drink your 10 ounces of water. Add a small squeeze of lemon or a few slices.";

/** Notification body for a due reminder. Custom labels are used as-is. */
export function reminderNotifyText(r: Reminder): string {
  if (r.kind === "hydration" && r.label === WATER_BREAK_LABEL) return WATER_BREAK_TEXT;
  if (r.kind === "hydration" && r.label === LEMON_WATER_LABEL) return LEMON_WATER_TEXT;
  return r.label;
}

/** Neutral text: no compound names, amounts or schedules. */
export const PEPTIDE_REMINDER_TEXT = "Time to log your peptide entry";

export function peptideReminderOn(data: AppData, group?: PeptideGroup): boolean {
  return data.peptideReminderCompounds.some((c) => data.peptideCompounds.includes(c) && (!group || peptideGroup(data, c) === group));
}

export function peptideReminderTime(data: AppData, group: PeptideGroup): string {
  return group === "night" ? data.settings.nightPeptideReminderTime : data.settings.peptideReminderTime;
}

/**
 * Each peptide group (morning / night) has an optional log reminder, due once per day
 * at or after its time, if at least one peptide in that group has it switched on.
 * It's a nudge to log, never a dosing schedule.
 */
export function peptideReminderDue(data: AppData, date: string, nowMin: number, group: PeptideGroup = "morning"): boolean {
  if (!peptideReminderOn(data, group)) return false;
  const last = group === "night" ? data.peptideReminderLastFiredNight : data.peptideReminderLastFired;
  if (last === date) return false;
  return nowMin >= minutesOf(peptideReminderTime(data, group));
}

/** Laser facial in-app reminder: once a day while it's due this month and unchecked. */
export function laserReminderDue(data: AppData, date: string, nowMin: number): boolean {
  if (!data.settings.laserReminderEnabled || data.laserReminderLastFired === date) return false;
  if (!laserVisible(data, date) || laserDoneOn(data, date)) return false;
  return nowMin >= minutesOf(data.settings.laserReminderTime);
}
