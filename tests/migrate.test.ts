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
    expect(active).toEqual(["m-selfimage", "m-breakfast", "m-weights", "m-peptides"]);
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

import { lifeSummary, lifeStreak, runsThisWeek, calendarWeekStart, winningStreak } from "@/lib/life";
import { LIFE_ITEMS } from "@/lib/defaults";

describe("Daily Life", () => {
  const data = createDefaultData();
  it("has the agreed order, Pray first (original 10 unchanged; Winning Streak next; 90 Day Reset items after)", () => {
    expect(data.lifeItems.slice(0, 11).map((i) => i.label)).toEqual([
      "Pray", "Day trading", "Gym", "Breakup Lounge work", "Stretching (30 minutes minimum)", "Neck work",
      "Foot scrub", "Red light therapy mask", "Self image", "Cold plunge", "Winning Streak",
    ]);
    expect(data.lifeItems.slice(11).map((i) => i.label)).toEqual([
      "Pray before I eat", "Read 1 page of the Bible", "Listen to 1 chapter of an audiobook",
      "Read one chapter of a physical book", "Complete the Money Workbook", "Thirty minutes of quiet time / red light mask", "Cook or meal prep",
      "Work towards your wealth & success", "Dictionary word of the week", "Pay self",
      "Grounding outdoors: nature", "Church", "Weekly reflection (journal entry)",
    ]);
  });
  it("old data gets the Daily Life list; old days count as unchecked", () => {
    const n = normalizeData(oldRev1());
    expect(n.lifeItems.length).toBe(LIFE_ITEMS.length);
    expect(lifeSummary(n, n.days["2026-11-02"], "2026-11-02")).toMatchObject({ done: 0, status: "empty" });
  });
  it("running counts only on scheduled run days (Mon/Wed/Fri)", () => {
    const thu = "2026-12-03", fri = "2026-12-04";
    expect(lifeSummary(data, undefined, thu).total).toBe(10); // 8 daily (incl. Winning Streak) + trading + BUL; no cold on Thursday
    expect(lifeSummary(data, undefined, fri).total).toBe(10); // no Day trading, no cold on Friday; run still counts
    const all = { ...emptyDay(), life: Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true])), winningNote: "a win" };
    expect(lifeSummary(data, all, thu).status).toBe("complete");
    expect(lifeSummary(data, all, fri).status).toBe("partial");
    expect(lifeSummary(data, { ...all, run: true }, fri).status).toBe("complete");
  });
  it("weekly run counter follows the calendar week start", () => {
    const d = createDefaultData();
    d.days = { "2026-11-29": { ...emptyDay(), run: true }, "2026-12-01": { ...emptyDay(), run: true }, "2026-12-06": { ...emptyDay(), run: true } };
    expect(calendarWeekStart("2026-12-03", 0)).toBe("2026-11-29");
    expect(runsThisWeek(d, "2026-12-03")).toBe(2);
    d.settings.weekStartsOn = 1;
    expect(runsThisWeek(d, "2026-12-03")).toBe(2); // Mon Nov 30 – Sun Dec 6
  });
  it("DATA_REV 14 drops a stored monthly Laser facial item and turns the reminder off, leaving laserDay/laserDone in place", () => {
    const base = createDefaultData();
    const n = normalizeData({
      ...base,
      rev: 13,
      settings: { ...base.settings, laserDay: 3, laserReminderEnabled: true, laserReminderTime: "10:00" },
      lifeItems: [
        ...base.lifeItems,
        { id: "l-laser", label: "Laser facial", active: true },
      ],
      laserDone: { "2026-12": "2026-12-03" },
    });
    expect(n.rev).toBe(DATA_REV);
    expect(n.lifeItems.some((i) => i.id === "l-laser" || i.label === "Laser facial" || i.label === "Laser facial (monthly)")).toBe(false);
    expect(n.settings.laserReminderEnabled).toBe(false);
    expect(n.settings.laserDay).toBe(3);
    expect(n.laserDone["2026-12"]).toBe("2026-12-03");
    expect(lifeSummary(n, undefined, "2026-12-03").total).toBe(10);
  });
  it("Neck stretch default note is 'Neck correction'", () => {
    expect(data.lifeItems.find((i) => i.id === "l-neck")?.note).toBe("Neck correction");
  });
  it("migrates the old Neck stretch default note, but leaves a customized note alone", () => {
    const base = createDefaultData();
    const oldNote = "Lie back with a basketball under your neck.";
    const withOld = normalizeData({
      ...base,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-neck" ? { ...i, note: oldNote } : i)),
    });
    expect(withOld.lifeItems.find((i) => i.id === "l-neck")?.note).toBe("Neck correction");
    const custom = normalizeData({
      ...base,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-neck" ? { ...i, note: "My own reminder" } : i)),
    });
    expect(custom.lifeItems.find((i) => i.id === "l-neck")?.note).toBe("My own reminder");
  });
  it("renames prior neck labels to Neck work and leaves a custom label alone", () => {
    const base = createDefaultData();
    for (const oldLabel of ["Neck hump", "Neck stretch", "Neck exercises"]) {
      const n = normalizeData({
        ...base,
        rev: 12,
        lifeItems: base.lifeItems.map((i) => (i.id === "l-neck" ? { ...i, label: oldLabel } : i)),
      });
      expect(n.lifeItems.find((i) => i.id === "l-neck")?.label).toBe("Neck work");
    }
    const custom = normalizeData({
      ...base,
      rev: 12,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-neck" ? { ...i, label: "My neck routine" } : i)),
    });
    expect(custom.lifeItems.find((i) => i.id === "l-neck")?.label).toBe("My neck routine");
  });
  it("renames prior payday labels to Pay self and moves Friday-only days to Thursday, leaving custom values alone", () => {
    const base = createDefaultData();
    for (const oldLabel of ["Trading profits payday", "Trading profits payday check", "Payday check"]) {
      const n = normalizeData({
        ...base,
        rev: 12,
        lifeItems: base.lifeItems.map((i) => (i.id === "l-payday" ? { ...i, label: oldLabel, days: [5] } : i)),
      });
      expect(n.lifeItems.find((i) => i.id === "l-payday")?.label).toBe("Pay self");
      expect(n.lifeItems.find((i) => i.id === "l-payday")?.days).toEqual([4]);
    }
    const custom = normalizeData({
      ...base,
      rev: 12,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-payday" ? { ...i, label: "Bonus day", days: [5] } : i)),
    });
    expect(custom.lifeItems.find((i) => i.id === "l-payday")?.label).toBe("Bonus day");
    expect(custom.lifeItems.find((i) => i.id === "l-payday")?.days).toEqual([4]);
    const customDays = normalizeData({
      ...base,
      rev: 12,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-payday" ? { ...i, label: "Pay self", days: [1, 2] } : i)),
    });
    expect(customDays.lifeItems.find((i) => i.id === "l-payday")?.days).toEqual([1, 2]);
  });
  it("renames prior quiet-time default labels to Thirty minutes of quiet time / red light mask, and leaves a custom label alone", () => {
    const base = createDefaultData();
    const priorFifteen = "15 minutes of quiet time";
    const priorTwenty = `${20} minutes of quiet time`;
    const priorThirtyAtNight = "Quiet time (30 min) with the red light mask, at night";
    const priorCouch = "Quiet time (30 min) with the red light mask, on the couch or wherever you like";
    const priorCouchLong = "Quiet time (30 min) with the red light mask, on the couch or wherever you like: everything off, phone on Do Not Disturb or off";
    const priorShort = "Quiet time (30 min) with the red light mask";
    for (const oldLabel of [priorFifteen, priorTwenty, priorThirtyAtNight, priorCouch, priorCouchLong, priorShort]) {
      const withOld = normalizeData({
        ...base,
        rev: 11,
        lifeItems: base.lifeItems.map((i) => (i.id === "l-quiet" ? { ...i, label: oldLabel } : i)),
      });
      expect(withOld.lifeItems.find((i) => i.id === "l-quiet")?.label).toBe("Thirty minutes of quiet time / red light mask");
    }
    const custom = normalizeData({
      ...base,
      rev: 11,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-quiet" ? { ...i, label: "My quiet practice" } : i)),
    });
    expect(custom.lifeItems.find((i) => i.id === "l-quiet")?.label).toBe("My quiet practice");
  });
  it("renames the dictionary and physical-book Daily Life defaults and leaves custom label or note alone", () => {
    const base = createDefaultData();
    const withOld = normalizeData({
      ...base,
      rev: 11,
      lifeItems: base.lifeItems.map((i) => {
        if (i.id === "l-dict") return { ...i, label: "Learn 1 new dictionary word", note: "4 new words a week (Mon–Thu)." };
        if (i.id === "l-book") return { ...i, label: "Read 1 chapter of a physical book" };
        return i;
      }),
    });
    expect(withOld.lifeItems.find((i) => i.id === "l-dict")).toMatchObject({
      label: "Dictionary word of the week",
      note: "1 new word a week: pick a fresh word Monday, use the same word Monday through Thursday.",
    });
    expect(withOld.lifeItems.find((i) => i.id === "l-book")?.label).toBe("Read one chapter of a physical book");
    const custom = normalizeData({
      ...base,
      rev: 11,
      lifeItems: base.lifeItems.map((i) => (i.id === "l-dict" ? { ...i, label: "My word habit", note: "custom note" } : i)),
    });
    expect(custom.lifeItems.find((i) => i.id === "l-dict")).toMatchObject({ label: "My word habit", note: "custom note" });
  });
  it("drops Posture cue (l-posture) from stored checklists and stops counting it; old day flags stay put", () => {
    const base = createDefaultData();
    const stored = [
      ...base.lifeItems,
      { id: "l-posture", label: "Posture cue", note: "Walk tall and straight, feet pointing forward. Nice and easy.", active: true },
    ];
    const n = normalizeData({
      ...base,
      lifeItems: stored,
      days: { "2026-12-03": { ...emptyDay(), life: { "l-pray": true, "l-posture": true } } },
    });
    expect(n.lifeItems.some((i) => i.id === "l-posture")).toBe(false);
    expect(n.lifeItems.map((i) => i.id)).not.toContain("l-posture");
    expect(n.days["2026-12-03"].life?.["l-posture"]).toBe(true); // kept in the day log, unused
    expect(lifeSummary(n, n.days["2026-12-03"], "2026-12-03")).toMatchObject({ done: 1, total: 10 });
  });
  it("streak counts consecutive complete days", () => {
    const d = createDefaultData();
    const all = () => ({ ...emptyDay(), life: Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true])), winningNote: "a win", run: true });
    d.days = { "2026-12-01": all(), "2026-12-02": all() };
    expect(lifeStreak(d, "2026-12-03")).toBe(2);
  });
});

describe("DATA_REV 18 Winning Streak", () => {
  it("adds l-winning to older stores and keeps existing day logs", () => {
    const n = normalizeData(oldRev1());
    expect(n.rev).toBe(DATA_REV);
    expect(n.lifeItems.find((i) => i.id === "l-winning")).toMatchObject({ label: "Winning Streak", active: true });
    expect(n.lifeItems.findIndex((i) => i.id === "l-winning")).toBe(10);
    expect(n.days["2026-11-02"].morning["m-coffee"]).toBe(true);
  });
  it("preserves a stored winning note and counts it as done only when non-empty", () => {
    const base = createDefaultData();
    const n = normalizeData({
      ...base,
      rev: 17,
      days: {
        "2026-12-06": { ...emptyDay(), winningNote: "Finished my workout" },
        "2026-12-07": { ...emptyDay(), winningNote: "   " },
      },
    });
    expect(n.days["2026-12-06"].winningNote).toBe("Finished my workout");
    expect(lifeSummary(n, n.days["2026-12-06"], "2026-12-06").done).toBe(1);
    expect(lifeSummary(n, n.days["2026-12-07"], "2026-12-07").done).toBe(0);
  });
  it("streak counts consecutive filled days, using yesterday if today is empty", () => {
    const d = createDefaultData();
    d.days = {
      "2026-12-04": { ...emptyDay(), winningNote: "win" },
      "2026-12-05": { ...emptyDay(), winningNote: "win" },
      "2026-12-06": { ...emptyDay(), winningNote: "win" },
    };
    expect(winningStreak(d, "2026-12-07")).toBe(3);
    expect(winningStreak(d, "2026-12-06")).toBe(3);
    d.days["2026-12-07"] = { ...emptyDay(), winningNote: "today" };
    expect(winningStreak(d, "2026-12-07")).toBe(4);
    delete d.days["2026-12-05"];
    expect(winningStreak(d, "2026-12-07")).toBe(2); // gap on the 5th breaks the earlier days off
  });
});

describe("DATA_REV 17 workout plan", () => {
  const rev16 = () => {
    const base = createDefaultData();
    // Rebuild the rev 16 stock plan: 4 sets x old reps for a few lifts plus the since-trimmed items.
    const w1 = base.workouts.find((w) => w.id === "w1")!;
    w1.exercises = [
      { id: "w1-warm", name: "Incline Treadmill Walk, Jog or Row", section: "warmup", sets: 1, reps: "10+ min", priority: false },
      { id: "w1-hipthrust", name: "Barbell Hip Thrusts", section: "main", sets: 4, reps: "10–12", priority: true },
      { id: "w1-legext", name: "Leg Extensions", section: "main", sets: 3, reps: "15", priority: false },
      { id: "w1-kickback", name: "Cable Kickbacks", section: "main", sets: 3, reps: "15 each leg", priority: false },
      { id: "w1-legpress", name: "Leg Press", section: "main", sets: 4, reps: "15", priority: false }, // Jax changed reps 12 → 15
      { id: "w1-custom", name: "Her Own Move", section: "main", sets: 5, reps: "5", priority: false },
      { id: "w1-hkr", name: "Hanging Knee Raises", section: "core", sets: 3, reps: "15", priority: false },
    ];
    const w6 = base.workouts.find((w) => w.id === "w6")!;
    w6.exercises = [
      { id: "w6-sledpush", name: "Sled Push (heavy)", section: "main", sets: 5, reps: "40 ft", priority: false },
      { id: "w6-tire", name: "Tire Flips", section: "main", sets: 4, reps: "6", priority: false },
      { id: "w6-suitcase", name: "Suitcase Carry", section: "core", sets: 4, reps: "40 ft each side", priority: false }, // edited sets: kept
      { id: "w6-deadlift", name: "Deadlift or Trap Bar Deadlift", section: "main", sets: 4, reps: "6", priority: true },
    ];
    return {
      ...base,
      rev: 16,
      weights: { "2026-12-01": 160 },
      settings: { ...base.settings, resetStart: "2026-12-07", stepsGoal: 7000 } as typeof base.settings,
      days: {
        "2026-12-02": {
          ...emptyDay(),
          servings: [true, true],
          waterExtras: [{ id: "x1", oz: 8, at: "2026-12-02T10:00:00" }],
          workout: {
            kind: "workout" as const,
            workoutId: "w1",
            status: "completed" as const,
            sets: {
              "w1-hipthrust": [{ weight: 135, reps: 10, done: true }],
              "w1-legext": [{ weight: 60, reps: 15, done: true }],
            },
          },
        },
      },
    };
  };

  it("updates untouched stock items, trims cut ones, and keeps edited and custom exercises", () => {
    const n = normalizeData(rev16());
    expect(n.rev).toBe(DATA_REV);
    expect(DATA_REV).toBe(18);
    const w1 = n.workouts.find((w) => w.id === "w1")!;
    expect(w1.exercises.map((e) => e.id)).toEqual(["w1-warm", "w1-hipthrust", "w1-legpress", "w1-custom", "w1-hkr"]);
    const get = (id: string) => w1.exercises.find((e) => e.id === id)!;
    expect([get("w1-hipthrust").sets, get("w1-hipthrust").reps, get("w1-hipthrust").priority]).toEqual([3, "8", true]);
    expect([get("w1-legpress").sets, get("w1-legpress").reps]).toEqual([3, "15"]); // reps edited by Jax, sets still stock
    expect([get("w1-custom").sets, get("w1-custom").reps]).toEqual([5, "5"]);
    expect([get("w1-hkr").sets, get("w1-hkr").reps]).toEqual([3, "8"]);
    expect([get("w1-warm").sets, get("w1-warm").reps]).toEqual([1, "10+ min"]);
    const w6 = n.workouts.find((w) => w.id === "w6")!;
    const g6 = (id: string) => w6.exercises.find((e) => e.id === id)!;
    expect([g6("w6-sledpush").sets, g6("w6-sledpush").reps]).toEqual([5, "40 ft"]);
    expect([g6("w6-tire").sets, g6("w6-tire").reps]).toEqual([3, "8"]);
    expect([g6("w6-deadlift").sets, g6("w6-deadlift").reps, g6("w6-deadlift").priority]).toEqual([3, "8", true]);
    expect(g6("w6-suitcase").sets).toBe(4); // edited, so not trimmed
  });

  it("leaves history, weights, servings, water extras, resetStart and stepsGoal untouched", () => {
    const input = rev16();
    const n = normalizeData(input);
    expect(n.days["2026-12-02"].workout?.sets).toEqual(input.days["2026-12-02"].workout.sets);
    expect(n.days["2026-12-02"].servings).toEqual([true, true]);
    expect(n.days["2026-12-02"].waterExtras).toEqual([{ id: "x1", oz: 8, at: "2026-12-02T10:00:00" }]);
    expect(n.weights).toEqual({ "2026-12-01": 160 });
    expect(n.settings.resetStart).toBe("2026-12-07");
    expect((n.settings as unknown as Record<string, unknown>).stepsGoal).toBe((input.settings as unknown as Record<string, unknown>).stepsGoal);
  });

  it("is idempotent, and does not re-run on rev 17 data", () => {
    const once = normalizeData(rev16());
    expect(normalizeData(JSON.parse(JSON.stringify(once))).workouts).toEqual(once.workouts);
    const edited = createDefaultData();
    edited.workouts[0].exercises.push({ id: "w1-legext", name: "Leg Extensions", section: "main", sets: 3, reps: "15", priority: false });
    expect(normalizeData(JSON.parse(JSON.stringify(edited))).workouts[0].exercises.some((e) => e.id === "w1-legext")).toBe(true);
  });

  it("new defaults: 6-8 main+core per day (Day 3 has 5), 3x8 on rep lifts, no foot wording, priority lifts flagged", () => {
    const ws = createDefaultData().workouts;
    const counts = ws.map((w) => w.exercises.filter((e) => e.section === "main" || e.section === "core").length);
    expect(counts).toEqual([7, 8, 5, 8, 8, 8]);
    const flagged = ws.flatMap((w) => w.exercises.filter((e) => e.priority).map((e) => e.id)).sort();
    expect(flagged).toEqual(["w1-hipthrust", "w2-latpd", "w2-latraise", "w4-hipthrust", "w4-rdl", "w5-latraise", "w6-deadlift"]);
    for (const id of ["w1-lunges", "w4-stepup", "w4-lunges", "w4-calf", "w6-sledpush", "w6-tire", "w6-farmer", "w6-sandbag", "w6-sleddrag", "w6-deadlift"]) {
      expect(ws.flatMap((w) => w.exercises).some((e) => e.id === id)).toBe(true);
    }
    expect(JSON.stringify(ws).toLowerCase()).not.toContain("foot");
    expect(ws.flatMap((w) => w.exercises).filter((e) => e.sets === 3 && e.reps === "8").length).toBeGreaterThan(25);
  });

  it("progression and deload notes use the requested wording", async () => {
    const { PROGRESSION_NOTE, DELOAD_NOTE } = await import("@/lib/defaults");
    expect(PROGRESSION_NOTE).toBe("When all 3 sets hit 8 reps for 2 sessions in a row on a lift, add 5 lb (lower body) or 2.5 lb (upper body) next session.");
    expect(DELOAD_NOTE).toBe("Every 4–6 weeks, take a deload week: same exercises, about 40% less weight or sets.");
  });
});
