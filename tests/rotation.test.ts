import { describe, expect, it } from "vitest";
import { createDefaultData } from "@/lib/defaults";
import { emptyDay } from "@/lib/completion";
import { lastCompletedWorkout, previousPerformance, suggestWorkout } from "@/lib/rotation";
import type { DayLog } from "@/lib/types";

const data = createDefaultData();
const W = data.workouts;
function done(id: string): DayLog {
  return { ...emptyDay(), workout: { kind: "workout", workoutId: id, status: "completed", sets: {} } };
}
function rest(): DayLog {
  return { ...emptyDay(), workout: { kind: "rest", status: "completed", sets: {} } };
}

describe("workout rotation", () => {
  it("starts at Day 1 with no history", () => {
    expect(suggestWorkout(W, {}, "2026-12-03")?.id).toBe("w1");
  });
  it("suggests the workout after the last completed one", () => {
    expect(suggestWorkout(W, { "2026-12-01": done("w1"), "2026-12-02": done("w2") }, "2026-12-03")?.id).toBe("w3");
  });
  it("rest days do not advance the rotation", () => {
    const days = { "2026-12-01": done("w2"), "2026-12-02": rest(), "2026-12-03": rest() };
    expect(suggestWorkout(W, days, "2026-12-04")?.id).toBe("w3");
  });
  it("in-progress (unfinished) workouts do not advance the rotation", () => {
    const days: Record<string, DayLog> = {
      "2026-12-01": done("w1"),
      "2026-12-02": { ...emptyDay(), workout: { kind: "workout", workoutId: "w2", status: "in_progress", sets: {} } },
    };
    expect(suggestWorkout(W, days, "2026-12-03")?.id).toBe("w2");
  });
  it("completing Day 5 suggests Day 6 (Strongman)", () => {
    const next = suggestWorkout(W, { "2026-12-01": done("w5") }, "2026-12-02");
    expect(next?.id).toBe("w6");
    expect(next?.focus).toBe("Strongman");
  });
  it("completing Day 6 wraps back to Day 1", () => {
    expect(suggestWorkout(W, { "2026-12-01": done("w6") }, "2026-12-02")?.id).toBe("w1");
  });
  it("follows a manually selected different workout", () => {
    expect(suggestWorkout(W, { "2026-12-01": done("w1"), "2026-12-02": done("w4") }, "2026-12-03")?.id).toBe("w5");
  });
  it("ignores sessions on or after the date being viewed", () => {
    const days = { "2026-12-01": done("w1"), "2026-12-05": done("w3") };
    expect(lastCompletedWorkout(days, "2026-12-03")?.workoutId).toBe("w1");
    expect(suggestWorkout(W, days, "2026-12-03")?.id).toBe("w2");
  });
  it("skips deactivated workouts", () => {
    const ws = W.map((w) => (w.id === "w3" ? { ...w, active: false } : w));
    expect(suggestWorkout(ws, { "2026-12-01": done("w2") }, "2026-12-02")?.id).toBe("w4");
    expect(suggestWorkout(ws, { "2026-12-01": done("w3") }, "2026-12-02")?.id).toBe("w4");
  });
  it("is not tied to weekdays", () => {
    // Same history, different calendar dates → same suggestion
    expect(suggestWorkout(W, { "2026-06-10": done("w1") }, "2026-06-20")?.id).toBe("w2");
  });
  it("finds previous performance for an exercise", () => {
    const d1 = done("w1");
    d1.workout!.sets["w1-hipthrust"] = [{ weight: 135, reps: 10, done: true }];
    const prev = previousPerformance({ "2026-12-01": d1, "2026-12-02": rest() }, "w1-hipthrust", "2026-12-04");
    expect(prev?.date).toBe("2026-12-01");
    expect(prev?.sets[0].weight).toBe(135);
  });
});
