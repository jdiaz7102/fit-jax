import type { DayLog, Workout } from "./types";

/** Active workouts in rotation order (by position). */
export function rotationOrder(workouts: Workout[]): Workout[] {
  return workouts.filter((w) => w.active).sort((a, b) => a.position - b.position);
}

/**
 * Most recent COMPLETED workout strictly before `beforeDate`.
 * Rest days and unfinished sessions are ignored, so they never advance the rotation.
 */
export function lastCompletedWorkout(
  days: Record<string, DayLog>,
  beforeDate: string,
): { date: string; workoutId: string } | null {
  let best: { date: string; workoutId: string } | null = null;
  for (const [date, day] of Object.entries(days)) {
    const w = day.workout;
    if (!w || w.kind !== "workout" || w.status !== "completed" || !w.workoutId) continue;
    if (date >= beforeDate) continue;
    if (!best || date > best.date) best = { date, workoutId: w.workoutId };
  }
  return best;
}

/** Suggest the next workout for `date`: the one after the last completed workout. */
export function suggestWorkout(workouts: Workout[], days: Record<string, DayLog>, date: string): Workout | null {
  const order = rotationOrder(workouts);
  if (!order.length) return null;
  const last = lastCompletedWorkout(days, date);
  if (!last) return order[0];
  const idx = order.findIndex((w) => w.id === last.workoutId);
  if (idx === -1) {
    // Last workout was deactivated: continue from the next position after it.
    const lastPos = workouts.find((w) => w.id === last.workoutId)?.position ?? 0;
    return order.find((w) => w.position > lastPos) ?? order[0];
  }
  return order[(idx + 1) % order.length];
}

/** Previous logged sets for an exercise before `date` (most recent session that logged it). */
export function previousPerformance(days: Record<string, DayLog>, exerciseId: string, date: string) {
  const dates = Object.keys(days)
    .filter((d) => d < date)
    .sort()
    .reverse();
  for (const d of dates) {
    const sets = days[d].workout?.sets?.[exerciseId];
    if (sets && sets.some((s) => s.done || s.weight != null || s.reps != null)) return { date: d, sets };
  }
  return null;
}
