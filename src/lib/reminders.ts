import { hydrationGoalMet } from "./completion";
import type { AppData, Reminder } from "./types";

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
 * which checks every 30s while FIT JAX is open.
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

/** Neutral text: no compound names, amounts or schedules. */
export const PEPTIDE_REMINDER_TEXT = "Time to log your peptide entry";

export function peptideReminderOn(data: AppData): boolean {
  return data.peptideReminderCompounds.some((c) => data.peptideCompounds.includes(c));
}

/**
 * The optional peptide log reminder is due once per day: at or after the chosen time,
 * if at least one compound has it switched on and it hasn't fired yet today.
 * It's a nudge to log, never a dosing schedule.
 */
export function peptideReminderDue(data: AppData, date: string, nowMin: number): boolean {
  if (!peptideReminderOn(data)) return false;
  if (data.peptideReminderLastFired === date) return false;
  return nowMin >= minutesOf(data.settings.peptideReminderTime);
}
