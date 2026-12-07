import { describe, expect, it } from "vitest";
import { createDefaultData, DATA_REV, DEFAULT_SUPPLEMENTS, LIFE_ITEMS, MORNING_HABITS } from "@/lib/defaults";
import { normalizeData } from "@/lib/normalize";
import { applyGroupLog, groupProgress, peptideDaySummary, anyPeptideLogged } from "@/lib/peptides";
import { buildBackup, parseBackup } from "@/lib/backup";
import { emptyDay } from "@/lib/completion";
import { applySuppGroupLog, groupSuppProgress } from "@/lib/supplements";
import { reminderNotifyText, WATER_BREAK_LABEL, WATER_BREAK_TEXT } from "@/lib/reminders";
import { isPhotoFile, PHOTO_ACCEPT } from "@/lib/photos";
import { HYDRATION_TIMES, waterCheckLabel, waterCheckTimeLabel } from "@/lib/defaults";
import { servingCount, waterOz } from "@/lib/completion";
import { HYDRATION_TRACKER_ID, isHydrationTracker, trackerDone, trackerTarget, trackerValue, trackersProgress } from "@/lib/trackers";
import {
  changeVsPrevious,
  displayToLb,
  firstMonthlyWeight,
  formatDelta,
  lbToDisplay,
  metricSeries,
  monthlyChange,
  needsMonthlyNudge,
  validateBmi,
  validateBodyFat,
  weightGoalStatus,
} from "@/lib/measures";
import type { MeasureEntry, TrackerDef } from "@/lib/types";

describe("Morning Routine and Daily Life defaults", () => {
  it("Morning Routine order is Self-image, Breakfast, Weights, Peptides with renamed breakfast", () => {
    expect(MORNING_HABITS.map((h) => `${h.id}:${h.label}`)).toEqual([
      "m-selfimage:Self-image",
      "m-breakfast:Breakfast",
      "m-weights:Weights",
      "m-peptides:Peptides",
    ]);
    expect(createDefaultData().morningHabits.find((h) => h.id === "m-weights")?.note).toBe("Log your lifts for the day.");
  });
  it("renames an old Protein cake breakfast label and inserts Weights after Breakfast, keeping check-offs", () => {
    const d = createDefaultData();
    const n = normalizeData({
      ...d,
      rev: 4,
      morningHabits: [
        { id: "m-breakfast", label: "Protein cake or breakfast", active: true },
        { id: "m-selfimage", label: "Self-image", active: true },
        { id: "m-peptides", label: "Peptides", active: true },
        { id: "m-coffee", label: "Coffee", active: false },
      ],
      days: { "2026-12-01": { ...emptyDay(), morning: { "m-breakfast": true } } },
    });
    expect(n.morningHabits.filter((h) => h.active).map((h) => h.id)).toEqual(["m-selfimage", "m-breakfast", "m-weights", "m-peptides"]);
    expect(n.morningHabits.find((h) => h.id === "m-breakfast")?.label).toBe("Breakfast");
    expect(n.morningHabits.find((h) => h.id === "m-coffee")?.active).toBe(false);
    expect(n.days["2026-12-01"].morning["m-breakfast"]).toBe(true);
    const custom = normalizeData({
      ...d,
      morningHabits: d.morningHabits.map((h) => (h.id === "m-breakfast" ? { ...h, label: "My breakfast" } : h)),
    });
    expect(custom.morningHabits.find((h) => h.id === "m-breakfast")?.label).toBe("My breakfast");
  });
  it("inserts private Self image after Red light therapy mask and Coffee is not a Daily Life item", () => {
    const ids = LIFE_ITEMS.map((i) => i.id);
    expect(ids.indexOf("l-selfimage")).toBe(ids.indexOf("l-redlight") + 1);
    expect(ids).not.toContain("l-posture");
    expect(LIFE_ITEMS.find((i) => i.id === "l-selfimage")).toMatchObject({ label: "Self image", private: true });
    expect(LIFE_ITEMS.some((i) => /coffee/i.test(i.label))).toBe(false);
    expect(MORNING_HABITS.some((h) => h.id === "m-coffee")).toBe(false);
  });
});

describe("privacy export", () => {
  it("strips Self image from default JSON export and preserves it on import when the file lacks it", () => {
    const d = createDefaultData();
    d.days["2026-12-03"] = { ...emptyDay(), life: { "l-pray": true, "l-selfimage": true } };
    const stripped = buildBackup(d);
    expect(stripped.includesPrivate).toBe(false);
    expect(stripped.data.lifeItems.some((i) => i.id === "l-selfimage")).toBe(false);
    expect(stripped.data.days["2026-12-03"].life?.["l-selfimage"]).toBeUndefined();
    expect(stripped.data.days["2026-12-03"].life?.["l-pray"]).toBe(true);
    const full = buildBackup(d, undefined, { includePrivate: true });
    expect(full.includesPrivate).toBe(true);
    expect(full.data.lifeItems.some((i) => i.id === "l-selfimage")).toBe(true);
    expect(full.data.days["2026-12-03"].life?.["l-selfimage"]).toBe(true);
    const imported = parseBackup(JSON.stringify(stripped), d).data;
    expect(imported.lifeItems.find((i) => i.id === "l-selfimage")?.private).toBe(true);
    expect(imported.days["2026-12-03"].life?.["l-selfimage"]).toBe(true);
  });
});

describe("privacy export: Self image write-in", () => {
  it("strips selfImageText from backups without private items, keeps it with them, and restores it on import", () => {
    const d = createDefaultData();
    d.days["2026-12-07"] = { ...emptyDay(), selfImageText: "I see someone steady.", selfImageNote: "morning routine note" };
    const stripped = buildBackup(d);
    expect(stripped.data.days["2026-12-07"].selfImageText).toBeUndefined();
    expect(JSON.stringify(stripped)).not.toContain("I see someone steady.");
    expect(stripped.data.days["2026-12-07"].selfImageNote).toBe("morning routine note");
    const full = buildBackup(d, undefined, { includePrivate: true });
    expect(full.data.days["2026-12-07"].selfImageText).toBe("I see someone steady.");
    const imported = parseBackup(JSON.stringify(stripped), d).data;
    expect(imported.days["2026-12-07"].selfImageText).toBe("I see someone steady.");
  });
});

describe("peptide bulk log", () => {
  it("logs remaining morning peptides without touching the night group, and undo is per date", () => {
    const d = createDefaultData();
    // default peptides are all morning
    d.peptideGroups["GHK-Cu"] = "night";
    const day = emptyDay();
    day.peptideChecks = { "BPC-157": true };
    const after = applyGroupLog(d, day, "morning", true);
    day.peptideChecks = after;
    const morn = groupProgress(d, day, "2026-12-03", "morning");
    const night = groupProgress(d, day, "2026-12-03", "night");
    expect(morn.done).toBe(morn.total);
    expect(night.done).toBe(0);
    expect(anyPeptideLogged(d, day, "2026-12-03")).toBe(true);
    day.peptideChecks = applyGroupLog(d, day, "morning", false);
    expect(groupProgress(d, day, "2026-12-03", "morning").done).toBe(0);
    expect(peptideDaySummary(d, day, "2026-12-04").any).toBe(false);
  });
});

describe("supplements stack", () => {
  it("defaults to the 6 morning + 3 night stack, including Ashwagandha, and migrates Amino acids", () => {
    const names = DEFAULT_SUPPLEMENTS.map((s) => s.name);
    expect(names).toEqual([
      "Creatine", "Aminos", "Vitamin D3 + K2", "Armor Thyroid", "Adderall", "Vitamin B complex",
      "Zinc", "Magnesium", "Ashwagandha",
    ]);
    const old = createDefaultData();
    const n = normalizeData({
      ...old,
      supplements: [
        { id: "s-creatine", name: "Creatine", slot: "morning", note: "", active: true },
        { id: "s-aminos", name: "Amino acids", slot: "morning", note: "", active: true },
      ],
    });
    expect(n.supplements.find((s) => s.id === "s-aminos")?.name).toBe("Aminos");
    expect(n.supplements.filter((s) => s.group === "morning")).toHaveLength(6);
    expect(n.supplements.filter((s) => s.group === "night")).toHaveLength(3);
    const day = emptyDay();
    day.supplements = applySuppGroupLog(n, day, "night", true);
    expect(groupSuppProgress(n, day, "night")).toMatchObject({ done: 3, total: 3 });
    expect(groupSuppProgress(n, day, "morning").done).toBe(0);
  });
});

describe("home Daily Goals", () => {
  it("counts progress per date so a new day starts at zero", () => {
    const water: TrackerDef = { id: "t-water", label: "Water", kind: "count", target: 8, active: true };
    const steps: TrackerDef = { id: "t-steps", label: "Steps", kind: "number", target: 10000, active: true };
    const chk: TrackerDef = { id: "t-read", label: "Read", kind: "check", target: null, active: true };
    const today = { ...emptyDay(), trackers: { "t-water": 8, "t-steps": 5000, "t-read": true } };
    const next = emptyDay();
    expect(trackerDone(water, today)).toBe(true);
    expect(trackerDone(steps, today)).toBe(false);
    expect(trackersProgress([water, steps, chk], today)).toEqual({ done: 2, total: 3 });
    expect(trackersProgress([water, steps, chk], next)).toEqual({ done: 0, total: 3 });
    expect(trackerValue(water, next)).toBe(0);
  });
});

function me(partial: Partial<MeasureEntry> & { date: string; kind: "monthly" | "weekly" }): MeasureEntry {
  return { id: partial.id ?? partial.date + partial.kind, custom: {}, ...partial };
}

describe("measurements", () => {
  const monthly = [
    me({ kind: "monthly", date: "2026-10-02", id: "m1", weightLb: 160, waistIn: 30, bodyFat: 28, bmi: 26 }),
    me({ kind: "monthly", date: "2026-11-02", id: "m2", weightLb: 150, waistIn: 29, bodyFat: 26, bmi: 25 }),
  ];
  it("month-to-month body size change and all-points change for body fat / BMI / weight", () => {
    const withWeekly = [
      ...monthly,
      me({ kind: "weekly", date: "2026-11-09", id: "w1", bodyFat: 25.6, bmi: 24.8, weightLb: 148 }),
    ];
    const waist = monthlyChange(withWeekly, "waistIn");
    expect(waist).toMatchObject({ latest: 29, prev: 30, delta: -1, prevDate: "2026-10-02" });
    const bf = changeVsPrevious(withWeekly, "bodyFat");
    expect(bf).toMatchObject({ latest: 25.6, prev: 26, delta: -0.4, prevDate: "2026-11-02" });
    expect(metricSeries(withWeekly, "bodyFat")).toHaveLength(3);
    expect(metricSeries(withWeekly, "waistIn")).toHaveLength(2);
    expect(metricSeries(withWeekly, "weightLb").map((p) => p.value)).toEqual([160, 150, 148]);
  });
  it("monthly nudge ignores weekly logs; partial weekly entries are valid", () => {
    const onlyWeekly = [me({ kind: "weekly", date: "2026-12-03", id: "w2", bodyFat: 25 })];
    expect(needsMonthlyNudge(onlyWeekly, "2026-12-03")).toBe(true);
    expect(needsMonthlyNudge(monthly.concat(me({ kind: "monthly", date: "2026-12-01", id: "m3", waistIn: 28 })), "2026-12-03")).toBe(false);
  });
  it("validates body fat 1-70 and BMI 10-70, and allows partial entries", () => {
    expect(validateBodyFat(0)).toBeTruthy();
    expect(validateBodyFat(71)).toBeTruthy();
    expect(validateBodyFat(22)).toBeNull();
    expect(validateBmi(9)).toBeTruthy();
    expect(validateBmi(24)).toBeNull();
    const n = normalizeData({ ...createDefaultData(), measureEntries: [me({ kind: "weekly", date: "2026-12-01", id: "ok", bodyFat: 22 })] });
    expect(n.measureEntries[0]).toMatchObject({ bodyFat: 22, bmi: null, weightLb: null });
  });
  it("unit conversion is display-only (stored as lb)", () => {
    expect(lbToDisplay(130, "kg")).toBeCloseTo(59, 0);
    expect(displayToLb(59, "kg")).toBeCloseTo(130, 0);
    const settings = createDefaultData().settings;
    settings.measureWeightUnit = "lb";
    expect(formatDelta(-0.4, "bf", settings)).toBe("-0.4 pts");
    expect(formatDelta(0.2, "bmi", settings)).toBe("+0.2");
  });
  it("weight goal range: above, inside, below, and none", () => {
    expect(weightGoalStatus(null, 160, 125, 130).state).toBe("none");
    expect(weightGoalStatus(140, 160, 125, 130)).toMatchObject({ state: "above", deltaLb: 10 });
    expect(weightGoalStatus(127, 160, 125, 130).state).toBe("inside");
    expect(weightGoalStatus(120, 160, 125, 130)).toMatchObject({ state: "below", deltaLb: 5 });
    expect(firstMonthlyWeight(monthly)).toBe(160);
  });
});

describe("water reminders 10 oz and hydration-backed Daily Goals", () => {
  it("defaults: 10 oz serving, 10 oz reminder labels, new checklist times, goal still 80", () => {
    const d = createDefaultData();
    expect(d.settings.servingOz).toBe(10);
    expect(d.settings.waterGoalOz).toBe(80);
    expect(HYDRATION_TIMES).toEqual(["07:00", "08:15", "09:30", "10:45", "12:00", "13:15", "14:30", "15:45", "17:00", "18:30"]);
    const water = d.reminders.filter((r) => r.kind === "hydration");
    expect(water).toHaveLength(10);
    expect(water.map((r) => r.time)).toEqual(HYDRATION_TIMES);
    expect(water.every((r) => r.label === WATER_BREAK_LABEL)).toBe(true);
    expect(reminderNotifyText(water[0])).toBe(WATER_BREAK_TEXT);
    expect(WATER_BREAK_TEXT).toBe("Time to drink your 10 ounces of water");
  });

  it("migrates stored 8 oz defaults only, and preserves custom serving size and labels", () => {
    const d = createDefaultData();
    d.settings.servingOz = 8;
    d.settings.waterGoalOz = 80;
    d.reminders = d.reminders.map((r) =>
      r.kind === "hydration" ? { ...r, label: "Water break — 8 oz" } : r,
    );
    const n = normalizeData(d);
    expect(n.settings.servingOz).toBe(10);
    expect(n.settings.waterGoalOz).toBe(80);
    expect(n.reminders.filter((r) => r.kind === "hydration").every((r) => r.label === WATER_BREAK_LABEL)).toBe(true);

    const custom = createDefaultData();
    custom.settings.servingOz = 12;
    custom.settings.waterGoalOz = 90;
    custom.reminders = custom.reminders.map((r, i) =>
      r.kind === "hydration" ? { ...r, label: i === 0 ? "My bottle — 16 oz" : WATER_BREAK_LABEL } : r,
    );
    const c = normalizeData(custom);
    expect(c.settings.servingOz).toBe(12);
    expect(c.settings.waterGoalOz).toBe(90);
    expect(c.reminders.find((r) => r.id === "r-water-1")?.label).toBe("My bottle — 16 oz");
    expect(reminderNotifyText(c.reminders.find((r) => r.id === "r-water-1")!)).toBe("My bottle — 16 oz");
  });

  it("checklist labels use the spoken times and 10 oz", () => {
    expect(HYDRATION_TIMES.map((t) => waterCheckLabel(t))).toEqual([
      "7 AM — 10 oz water",
      "8:15 AM — 10 oz water",
      "9:30 AM — 10 oz water",
      "10:45 AM — 10 oz water",
      "Noon — 10 oz water",
      "1:15 PM — 10 oz water",
      "2:30 PM — 10 oz water",
      "3:45 PM — 10 oz water",
      "5 PM — 10 oz water",
      "6:30 PM — 10 oz water",
    ]);
  });

  it("migrates stock hydration times to the new slots, keeps custom times, and leaves servings and the reset start alone", () => {
    const d = createDefaultData();
    d.rev = 14;
    d.settings.resetStart = "2026-12-07";
    d.reminders = createDefaultData().reminders.map((r) => {
      const oldTimes = ["07:30", "09:00", "10:30", "12:00", "13:30", "15:00", "16:30", "18:00", "19:00", "20:00"];
      if (r.kind === "hydration") {
        const i = Number(r.id.replace("r-water-", "")) - 1;
        return { ...r, time: r.id === "r-water-2" ? "09:15" : oldTimes[i] };
      }
      return r;
    });
    const day = emptyDay();
    day.servings = [true, true, true];
    day.waterExtras = [{ id: "x1", oz: 16, at: "2026-12-04T12:00:00.000Z" }];
    d.days["2026-12-04"] = day;
    const n = normalizeData(d);
    expect(n.rev).toBe(DATA_REV);
    expect(n.settings.resetStart).toBe("2026-12-07");
    const water = n.reminders.filter((r) => r.kind === "hydration");
    expect(water.map((r) => r.time)).toEqual(["07:00", "09:15", "09:30", "10:45", "12:00", "13:15", "14:30", "15:45", "17:00", "18:30"]);
    expect(n.days["2026-12-04"].servings).toEqual([true, true, true]);
    expect(n.days["2026-12-04"].waterExtras).toEqual(day.waterExtras);
    expect(waterOz(n.days["2026-12-04"], 10)).toBe(46);
  });

  it("checking a water slot adds 10 oz to the daily total", () => {
    const day = emptyDay();
    expect(waterOz(day, 10)).toBe(0);
    day.servings[0] = true;
    expect(waterOz(day, 10)).toBe(10);
    day.servings[9] = true;
    expect(waterOz(day, 10)).toBe(20);
  });

  it("spoken times stay short for the compact checklist", () => {
    expect(HYDRATION_TIMES.map((t) => waterCheckTimeLabel(t))).toEqual([
      "7 AM", "8:15 AM", "9:30 AM", "10:45 AM", "Noon", "1:15 PM", "2:30 PM", "3:45 PM", "5 PM", "6:30 PM",
    ]);
  });

  it("DATA_REV 16 drops the steps daily goal and the Water tracker, leaving servings, extras, reset start, and other goals alone", () => {
    const d = createDefaultData();
    d.rev = 15;
    d.settings.resetStart = "2026-12-07";
    d.goalDefs = [
      { id: "g-steps", label: "10,000+ steps", kind: "steps", active: true },
      { id: "g-water", label: "80 oz of water", kind: "water", active: true },
      { id: "g-protein", label: "Protein-rich meals", kind: "protein", active: true },
      { id: "g-custom", label: "Journal", kind: "custom", active: true },
    ];
    d.trackers = [
      { id: HYDRATION_TRACKER_ID, label: "Water", kind: "count", target: null, active: true },
      { id: "t-steps", label: "Steps", kind: "number", target: 10000, active: true },
      { id: "t-read", label: "Read", kind: "check", target: null, active: true },
    ];
    const day = emptyDay();
    day.servings = [true, true, true, true];
    day.waterExtras = [{ id: "x1", oz: 16, at: "2026-12-04T12:00:00.000Z" }];
    day.steps = 8421;
    day.trackers = { [HYDRATION_TRACKER_ID]: 4, "t-read": true };
    d.days["2026-12-04"] = day;
    const n = normalizeData(d);
    expect(n.rev).toBe(DATA_REV);
    expect(n.settings.resetStart).toBe("2026-12-07");
    expect(n.goalDefs.map((g) => g.id)).toEqual(["g-water", "g-protein", "g-custom"]);
    expect(n.trackers.map((t) => t.id)).toEqual(["t-read"]);
    expect(n.days["2026-12-04"].servings).toEqual([true, true, true, true]);
    expect(n.days["2026-12-04"].waterExtras).toEqual(day.waterExtras);
    expect(n.days["2026-12-04"].steps).toBe(8421);
    expect(n.days["2026-12-04"].trackers).toEqual({ [HYDRATION_TRACKER_ID]: 4, "t-read": true });
    expect(waterOz(n.days["2026-12-04"], 10)).toBe(56);
    expect(n.settings.stepsGoal).toBe(10000);
  });

  it("Daily Goals Water reads Hydration servings, not a second counter", () => {
    const d = createDefaultData();
    const water = { id: HYDRATION_TRACKER_ID, label: "Water", kind: "count" as const, target: 8, active: true };
    expect(isHydrationTracker(water)).toBe(true);
    const day = emptyDay();
    day.servings = Array.from({ length: 8 }, (_, i) => i < 3);
    expect(trackerValue(water, day, d)).toBe(3);
    expect(trackerTarget(water, day, d)).toBe(8); // 80 oz / 10 oz
    expect(trackerDone(water, day, d)).toBe(false);
    expect(waterOz(day, 10)).toBe(30);
    day.servings = Array(8).fill(true);
    expect(trackerDone(water, day, d)).toBe(true);
    expect(servingCount(80, 10)).toBe(8);
  });
});

describe("peptide night reminder last-fired is kept on normalize", () => {
  it("preserves peptideReminderLastFiredNight so the night reminder does not re-fire", () => {
    const d = createDefaultData();
    d.peptideReminderLastFired = "2026-12-02";
    d.peptideReminderLastFiredNight = "2026-12-03";
    const n = normalizeData(d);
    expect(n.peptideReminderLastFired).toBe("2026-12-02");
    expect(n.peptideReminderLastFiredNight).toBe("2026-12-03");
  });
  it("drops invalid night last-fired values", () => {
    const d = createDefaultData();
    (d as { peptideReminderLastFiredNight?: string }).peptideReminderLastFiredNight = "not-a-date";
    const n = normalizeData(d);
    expect(n.peptideReminderLastFiredNight).toBeUndefined();
  });
});


describe("goal photo picker accepts PNG (including iPhone IMG_1919.PNG)", () => {
  it("lists png in the accept attribute and recognizes .PNG even without a MIME type", () => {
    expect(PHOTO_ACCEPT).toMatch(/image\/png/);
    expect(PHOTO_ACCEPT).toMatch(/\.png/);
    expect(PHOTO_ACCEPT).toMatch(/image\/heic/);
    expect(isPhotoFile({ name: "IMG_1919.PNG", type: "" })).toBe(true);
    expect(isPhotoFile({ name: "goal.jpg", type: "image/jpeg" })).toBe(true);
    expect(isPhotoFile({ name: "notes.txt", type: "text/plain" })).toBe(false);
  });
});
