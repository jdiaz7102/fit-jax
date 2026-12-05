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

import { lifeSummary, lifeStreak, runsThisWeek, calendarWeekStart } from "@/lib/life";
import { LIFE_ITEMS } from "@/lib/defaults";

describe("Daily Life", () => {
  const data = createDefaultData();
  it("has the agreed order, Pray first (original 10 unchanged; 90 Day Reset items after)", () => {
    expect(data.lifeItems.slice(0, 10).map((i) => i.label)).toEqual([
      "Pray", "Day trading", "Gym", "Breakup Lounge work", "Stretching (30 minutes minimum)", "Neck work",
      "Foot scrub", "Red light therapy mask", "Self image", "Cold plunge",
    ]);
    expect(data.lifeItems.slice(10).map((i) => i.label)).toEqual([
      "Pray for others", "Pray before I eat", "Read 1 page of the Bible", "Listen to 1 chapter of an audiobook",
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
    expect(lifeSummary(data, undefined, thu).total).toBe(9); // 7 daily + trading + BUL; no cold on Thursday
    expect(lifeSummary(data, undefined, fri).total).toBe(9); // no Day trading, no cold on Friday; run still counts
    const all = { ...emptyDay(), life: Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true])) };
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
    expect(lifeSummary(n, undefined, "2026-12-03").total).toBe(9);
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
    expect(lifeSummary(n, n.days["2026-12-03"], "2026-12-03")).toMatchObject({ done: 1, total: 9 });
  });
  it("streak counts consecutive complete days", () => {
    const d = createDefaultData();
    const all = () => ({ ...emptyDay(), life: Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true])), run: true });
    d.days = { "2026-12-01": all(), "2026-12-02": all() };
    expect(lifeStreak(d, "2026-12-03")).toBe(2);
  });
});
