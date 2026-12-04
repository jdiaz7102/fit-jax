import { describe, expect, it } from "vitest";
import { createDefaultData, DATA_REV } from "@/lib/defaults";
import { normalizeData } from "@/lib/normalize";
import { suggestWorkout } from "@/lib/rotation";
import { groupProgress, morningPeptidesDone } from "@/lib/peptides";
import { isWeighInDay, measurementsEditable } from "@/lib/weighin";
import { emptyDay } from "@/lib/completion";

function oldRev1() {
  const d = createDefaultData() as unknown as Record<string, unknown>;
  const workouts = (d.workouts as { id: string; name: string }[]).filter((w) => w.id !== "w6");
  workouts[0].name = "My edited Day 1";
  return {
    ...d,
    rev: undefined,
    workouts,
    morningHabits: [
      { id: "m-weighin", label: "Morning weigh-in", active: true },
      { id: "m-coffee", label: "Coffee", active: true },
      { id: "m-breakfast", label: "Protein cake or breakfast", active: true },
      { id: "m-creatine", label: "Creatine", active: true },
    ],
    peptideGroups: undefined,
    days: { "2026-11-02": { ...emptyDay(), morning: { "m-coffee": true, "m-breakfast": true } } },
  };
}

describe("migrations", () => {
  it("adds Day 6 to stored workouts without touching edited ones", () => {
    const n = normalizeData(oldRev1());
    expect(n.rev).toBe(DATA_REV);
    expect(n.workouts.map((w) => w.id)).toEqual(["w1", "w2", "w3", "w4", "w5", "w6"]);
    expect(n.workouts[0].name).toBe("My edited Day 1");
    const w6 = n.workouts.find((w) => w.id === "w6")!;
    expect(w6.position).toBe(6);
    expect(w6.focus).toBe("Strongman");
    expect(suggestWorkout(n.workouts, { "2026-12-01": { ...emptyDay(), workout: { kind: "workout", workoutId: "w5", status: "completed", sets: {} } } }, "2026-12-02")?.id).toBe("w6");
  });
  it("does not re-add Day 6 after the user removes it (rev >= 3)", () => {
    const d = createDefaultData();
    d.workouts = d.workouts.filter((w) => w.id !== "w6");
    expect(normalizeData(JSON.parse(JSON.stringify(d))).workouts.some((w) => w.id === "w6")).toBe(false);
  });
  it("morning routine: retired items kept inactive, old checks preserved", () => {
    const n = normalizeData(oldRev1());
    const active = n.morningHabits.filter((h) => h.active).map((h) => h.id);
    expect(active).toEqual(["m-breakfast", "m-selfimage", "m-peptides"]);
    expect(n.morningHabits.find((h) => h.id === "m-coffee")?.active).toBe(false);
    expect(n.days["2026-11-02"].morning["m-coffee"]).toBe(true);
  });
  it("existing peptides default to the Morning group", () => {
    const n = normalizeData(oldRev1());
    expect(Object.values(n.peptideGroups).every((g) => g === "morning")).toBe(true);
    const day = { ...emptyDay(), peptideChecks: Object.fromEntries(n.peptideCompounds.map((c) => [c, true])) };
    expect(groupProgress(n, day, "2026-12-01", "morning").done).toBe(n.peptideCompounds.length);
    expect(morningPeptidesDone(n, day, "2026-12-01")).toBe(true);
    expect(morningPeptidesDone(n, emptyDay(), "2026-12-01")).toBe(false);
  });
  it("weigh-in defaults to Monday; weekly measurements only editable that day", () => {
    const n = createDefaultData();
    expect(isWeighInDay(n, "2026-11-30")).toBe(true); // Monday
    expect(isWeighInDay(n, "2026-12-01")).toBe(false);
    expect(measurementsEditable(n, "2026-12-01")).toBe(false);
    n.settings.measurementMode = "daily";
    expect(measurementsEditable(n, "2026-12-01")).toBe(true);
  });
});
