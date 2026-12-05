import type { AppData, DayLog, GoalDef, Meal, Workout } from "./types";
import { morningPeptidesDone } from "./peptides";
import { bodyFatDone, isWeighInDay, weightDone } from "./weighin";

export const MAIN_MEALS: Meal[] = ["breakfast", "lunch", "dinner"];
export type DayStatus = "complete" | "partial" | "rest" | "empty";

export function emptyDay(): DayLog {
  return {
    morning: {},
    servings: [],
    waterExtras: [],
    meals: {
      breakfast: { protein: false, carbs: false, fats: false },
      lunch: { protein: false, carbs: false, fats: false },
      dinner: { protein: false, carbs: false, fats: false },
      snack: { protein: false, carbs: false, fats: false },
    },
    supplements: {},
    goals: {},
    steps: null,
    sleepHours: null,
    notes: "",
    schedule: {},
    additional: {},
  };
}

export function waterGoal(data: AppData, day?: DayLog): number {
  return day?.waterGoalOz ?? data.settings.waterGoalOz;
}

export function servingCount(goalOz: number, servingOz: number): number {
  return Math.max(1, Math.ceil(goalOz / Math.max(1, servingOz)));
}

export function waterOz(day: DayLog | undefined, servingOz: number): number {
  if (!day) return 0;
  const fromServings = day.servings.filter(Boolean).length * servingOz;
  const extra = day.waterExtras.reduce((s, e) => s + (Number.isFinite(e.oz) ? e.oz : 0), 0);
  return fromServings + extra;
}

export function hydrationGoalMet(data: AppData, day: DayLog | undefined): boolean {
  return waterOz(day, data.settings.servingOz) >= waterGoal(data, day);
}

/** Total required sets for a workout given the day's chosen cardio (cardio is choose-one). */
export function workoutSetProgress(workout: Workout | undefined, day: DayLog | undefined): { done: number; total: number } {
  if (!workout) return { done: 0, total: 0 };
  let done = 0;
  let total = 0;
  const hasCardio = workout.exercises.some((e) => e.section === "cardio");
  for (const ex of workout.exercises) {
    if (ex.section === "cardio") continue;
    total += ex.sets;
    done += Math.min(ex.sets, (day?.workout?.sets?.[ex.id] ?? []).filter((s) => s.done).length);
  }
  if (hasCardio) {
    total += 1;
    const choice = day?.workout?.cardioChoice;
    if (choice && (day?.workout?.sets?.[choice] ?? []).some((s) => s.done)) done += 1;
  }
  return { done, total };
}

export function workoutScore(data: AppData, day: DayLog | undefined): number {
  const w = day?.workout;
  if (!w) return 0;
  if (w.kind === "rest" || w.status === "completed") return 1;
  const workout = data.workouts.find((x) => x.id === w.workoutId);
  const { done, total } = workoutSetProgress(workout, day);
  return total ? done / total : 0;
}

function creatineTaken(data: AppData, day: DayLog): boolean {
  const supp = data.supplements.filter((s) => s.active && /creatine/i.test(s.name)).some((s) => day.supplements[s.id]);
  const habit = data.morningHabits.filter((h) => h.active && /creatine/i.test(h.label)).some((h) => day.morning[h.id]);
  return supp || habit;
}

export function goalMet(data: AppData, day: DayLog | undefined, goal: GoalDef): boolean {
  if (!day) return false;
  const s = data.settings;
  switch (goal.kind) {
    case "steps":
      return (day.steps ?? 0) >= s.stepsGoal;
    case "water":
      return hydrationGoalMet(data, day);
    case "protein":
      return MAIN_MEALS.every((m) => day.meals[m]?.protein);
    case "creatine":
      return creatineTaken(data, day);
    case "sleep":
      return (day.sleepHours ?? 0) >= s.sleepMinH;
    case "workout":
      return !!day.workout && (day.workout.kind === "rest" || day.workout.status === "completed");
    case "custom":
      return !!day.goals[goal.id];
  }
}

export interface DaySummary {
  pct: number; // 0..100 integer
  status: DayStatus;
  sections: Record<string, number>; // 0..1 per section
}

/**
 * Daily completion = average of the sections that have items:
 * morning routine, hydration, nutrition (breakfast/lunch/dinner P/C/F, snack optional),
 * workout (rest day counts as done), supplements, daily goals.
 *
 * Calendar colour: accent = 100%, gray = rest day (not 100%), hot = partial, none = nothing logged.
 */
/** Is a Morning Routine item done? Peptides mirrors the morning peptide checklist. */
export function morningItemDone(data: AppData, day: DayLog | undefined, date: string, habitId: string): boolean {
  if (habitId === "m-peptides") return morningPeptidesDone(data, day, date);
  return !!day?.morning[habitId];
}

export function summarizeDay(data: AppData, day: DayLog | undefined, date: string): DaySummary {
  const sections: Record<string, number> = {};
  if (!day) return { pct: 0, status: "empty", sections };
  const habits = data.morningHabits.filter((h) => h.active);
  if (habits.length) sections.morning = habits.filter((h) => morningItemDone(data, day, date, h.id)).length / habits.length;
  // Weekly weigh-in + body fat count only on the weigh-in weekday.
  if (date && isWeighInDay(data, date)) sections.weighin = (Number(weightDone(data, day, date)) + Number(bodyFatDone(data, day, date))) / 2;
  const goalOz = waterGoal(data, day);
  if (goalOz > 0) sections.hydration = Math.min(1, waterOz(day, data.settings.servingOz) / goalOz);
  let meals = 0;
  for (const m of MAIN_MEALS) {
    const x = day.meals[m];
    if (x) meals += Number(x.protein) + Number(x.carbs) + Number(x.fats);
  }
  sections.nutrition = meals / 9;
  if (rotationHasWorkouts(data)) sections.workout = workoutScore(data, day);
  const supps = data.supplements.filter((s) => s.active);
  if (supps.length) sections.supplements = supps.filter((s) => day.supplements[s.id]).length / supps.length;
  const goals = data.goalDefs.filter((g) => g.active);
  if (goals.length) sections.goals = goals.filter((g) => goalMet(data, day, g)).length / goals.length;

  const vals = Object.values(sections);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const pct = avg >= 0.9999 ? 100 : Math.floor(avg * 100);
  let status: DayStatus;
  if (pct === 100) status = "complete";
  else if (day.workout?.kind === "rest") status = "rest";
  else if (pct > 0) status = "partial";
  else status = "empty";
  return { pct, status, sections };
}

function rotationHasWorkouts(data: AppData) {
  return data.workouts.some((w) => w.active);
}
