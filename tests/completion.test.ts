import { describe, expect, it } from "vitest";
import { createDefaultData } from "@/lib/defaults";
import { emptyDay, goalMet, servingCount, summarizeDay, waterOz, workoutSetProgress } from "@/lib/completion";
import type { AppData, DayLog } from "@/lib/types";

function fullDay(data: AppData): DayLog {
  const d = emptyDay();
  data.morningHabits.forEach((h) => (d.morning[h.id] = true));
  d.peptideChecks = Object.fromEntries(data.peptideCompounds.map((c) => [c, true]));
  d.servings = Array(10).fill(true);
  for (const m of ["breakfast", "lunch", "dinner"] as const) d.meals[m] = { protein: true, carbs: true, fats: true };
  d.workout = { kind: "workout", workoutId: "w1", status: "completed", sets: {} };
  data.supplements.forEach((s) => (d.supplements[s.id] = true));
  d.steps = 12000;
  d.sleepHours = 7.5;
  return d;
}

describe("completion %", () => {
  const data = createDefaultData();
  it("empty day is 0% / empty", () => {
    expect(summarizeDay(data, undefined, "2026-01-01")).toMatchObject({ pct: 0, status: "empty" });
    expect(summarizeDay(data, emptyDay(), "2026-01-01")).toMatchObject({ pct: 0, status: "empty" });
  });
  it("everything done is 100% / complete (teal)", () => {
    expect(summarizeDay(data, fullDay(data), "2026-01-01")).toMatchObject({ pct: 100, status: "complete" });
  });
  it("partial day is amber with a percentage between 0 and 100", () => {
    const d = emptyDay();
    d.servings = Array(4).fill(true); // 40/80 oz at 10 oz per serving
    const s = summarizeDay(data, d, "2026-01-01");
    expect(s.status).toBe("partial");
    expect(s.sections.hydration).toBe(0.5);
    expect(s.pct).toBeGreaterThan(0);
    expect(s.pct).toBeLessThan(100);
  });
  it("rest day that isn't fully complete shows gray (rest)", () => {
    const d = emptyDay();
    d.workout = { kind: "rest", status: "completed", sets: {} };
    expect(summarizeDay(data, d, "2026-01-01").status).toBe("rest");
  });
  it("rest day with every goal done is teal", () => {
    const d = fullDay(data);
    d.workout = { kind: "rest", status: "completed", sets: {} };
    expect(summarizeDay(data, d, "2026-01-01")).toMatchObject({ pct: 100, status: "complete" });
  });
  it("snack is optional and does not reduce nutrition", () => {
    const d = fullDay(data);
    d.meals.snack = { protein: false, carbs: false, fats: false };
    expect(summarizeDay(data, d, "2026-01-01").sections.nutrition).toBe(1);
  });
  it("water: custom quantities add up and goal snapshot is respected", () => {
    const d = emptyDay();
    d.servings = [true, true];
    d.waterExtras = [{ id: "x", oz: 12, at: "" }];
    expect(waterOz(d, 8)).toBe(28);
    d.waterGoalOz = 28;
    expect(goalMet(data, d, data.goalDefs.find((g) => g.kind === "water")!)).toBe(true);
    expect(servingCount(80, 8)).toBe(10);
    expect(servingCount(100, 8)).toBe(13);
  });
  it("defaults no longer include a steps daily goal, and percentages count the remaining goals", () => {
    expect(data.goalDefs.some((g) => g.id === "g-steps" || g.kind === "steps")).toBe(false);
    expect(data.goalDefs.map((g) => g.id)).toEqual(["g-water", "g-protein", "g-creatine", "g-sleep", "g-workout"]);
    const d = fullDay(data);
    d.steps = 0;
    expect(summarizeDay(data, d, "2026-01-01")).toMatchObject({ pct: 100, status: "complete" });
    expect(summarizeDay(data, d, "2026-01-01").sections.goals).toBe(1);
  });

  it("goals: sleep, protein-rich meals, creatine; retired steps kind still evaluates", () => {
    const d = emptyDay();
    const g = (k: string) => data.goalDefs.find((x) => x.kind === k)!;
    const stepsGoal = { id: "g-steps", label: "10,000+ steps", kind: "steps" as const, active: true };
    d.steps = 9999;
    expect(goalMet(data, d, stepsGoal)).toBe(false);
    d.steps = 10000;
    expect(goalMet(data, d, stepsGoal)).toBe(true);
    d.sleepHours = 6.5;
    expect(goalMet(data, d, g("sleep"))).toBe(false);
    d.sleepHours = 7;
    expect(goalMet(data, d, g("sleep"))).toBe(true);
    d.meals.breakfast.protein = d.meals.lunch.protein = true;
    expect(goalMet(data, d, g("protein"))).toBe(false);
    d.meals.dinner.protein = true;
    expect(goalMet(data, d, g("protein"))).toBe(true);
    expect(goalMet(data, d, g("creatine"))).toBe(false);
    d.supplements["s-creatine"] = true;
    expect(goalMet(data, d, g("creatine"))).toBe(true);
  });
  it("workout set progress counts one chosen cardio on Day 3", () => {
    const w3 = data.workouts.find((w) => w.id === "w3")!;
    const d = emptyDay();
    d.workout = { kind: "workout", workoutId: "w3", status: "in_progress", sets: {}, cardioChoice: "w3-run" };
    const before = workoutSetProgress(w3, d);
    expect(before.total).toBe(3 * 5 + 1 + 1); // 5 core x3, stretching, one cardio
    d.workout.sets["w3-run"] = [{ weight: null, reps: null, done: true }];
    d.workout.sets["w3-not-chosen"] = [{ weight: null, reps: null, done: true }]; // not chosen → ignored
    expect(workoutSetProgress(w3, d).done).toBe(1);
  });
});

import { goalProgress, weeklySummaries, monthlySummaries } from "@/lib/body";
describe("body progress", () => {
  it("goal progress from 160 → 130", () => {
    expect(goalProgress(160, 130, 145)).toEqual({ lost: 15, toGo: 15, pct: 50 });
    expect(goalProgress(160, 130, null).pct).toBe(0);
    expect(goalProgress(160, 130, 125).pct).toBe(100);
  });
  it("weekly and monthly summaries average weigh-ins and compute change", () => {
    const d = createDefaultData();
    d.weights = { "2026-11-23": 160, "2026-11-25": 158, "2026-11-30": 157, "2026-12-02": 155 };
    const w = weeklySummaries(d, 3, "2026-12-03");
    expect(w[0]).toMatchObject({ key: "2026-11-30", avg: 156, weighIns: 2, change: -3 });
    const m = monthlySummaries(d, 2, "2026-12-03");
    expect(m[0]).toMatchObject({ key: "2026-12", avg: 155 });
    expect(m[1]).toMatchObject({ key: "2026-11", avg: 158.3 });
  });
});
