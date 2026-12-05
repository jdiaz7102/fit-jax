import { describe, expect, it } from "vitest";
import { createDefaultData, DATA_REV, LIFE_ITEMS, RESET_START_DEFAULT } from "@/lib/defaults";
import { normalizeData } from "@/lib/normalize";
import { emptyDay } from "@/lib/completion";
import { laserDate, laserVisible, lifeItemApplies, lifeSummary } from "@/lib/life";
import { dayPlan, FRIDAY_MORNING, MIRRORING_LINE, MONDAY_SHOWER, OPENING_LINES, OPTIONAL_OFFSITE, QUIET_TIME_BEFORE_BED, QUIET_TIME_BEFORE_BED_WEEKEND, resetDate, resetMilestone, resetStatus, REST_OF_DAY_BUL, SATURDAY_MORNING, SUNDAY_MORNING, WAKE_LINE, weekdayMorning, WEEKEND_AFTERNOON, weekPlan } from "@/lib/reset";
import type { AppData, DayLog } from "@/lib/types";

// 2026-12-07 is a Monday (Day 1). 2026-12-04 Fri, 12-05 Sat, 12-06 Sun.
const MON = "2026-12-07", TUE = "2026-12-08", THU = "2026-12-10", FRI = "2026-12-11", SAT = "2026-12-12", SUN = "2026-12-13";

/** A saved rev-5 store: the 10 original Daily Life items with some history and edits. */
function rev5(): Partial<AppData> {
  const d = createDefaultData() as unknown as Record<string, unknown> & AppData;
  const old = LIFE_ITEMS.slice(0, 10).map(({ id, label, note, active, private: p }) => ({ id, label, ...(note ? { note } : {}), active, ...(p ? { private: true } : {}) }));
  const days: Record<string, DayLog> = {
    "2026-12-01": { ...emptyDay(), life: { "l-pray": true, "l-trading": true, "l-selfimage": true }, notes: "my note" },
    "2026-12-05": { ...emptyDay(), life: { "l-trading": true, "l-bul": true } }, // a Saturday check-off
  };
  const settings = { ...d.settings } as unknown as Record<string, unknown>;
  delete settings.resetStart;
  return { ...d, rev: 5, settings, lifeItems: old.map((i) => (i.id === "l-cold" ? { ...i, active: false } : i)), days } as unknown as Partial<AppData>;
}

describe("DATA_REV 6 migration", () => {
  it("bumps the revision and adds the 90 Day Reset items after the originals", () => {
    expect(DATA_REV).toBe(11);
    const n = normalizeData(rev5());
    expect(n.rev).toBe(11);
    expect(n.lifeItems.length).toBe(LIFE_ITEMS.length);
    expect(n.lifeItems.slice(0, 10).map((i) => i.id)).toEqual(LIFE_ITEMS.slice(0, 10).map((i) => i.id));
    expect(n.lifeItems.find((i) => i.id === "l-church")).toMatchObject({ label: "Church", days: [0], reset: true, active: true });
    expect(n.settings.resetStart).toBe(RESET_START_DEFAULT);
  });
  it("never drops history or edits: days, notes, private flags and turned-off items survive", () => {
    const input = rev5();
    const n = normalizeData(input);
    expect(n.days["2026-12-01"].life).toEqual({ "l-pray": true, "l-trading": true, "l-selfimage": true });
    expect(n.days["2026-12-01"].notes).toBe("my note");
    expect(n.days["2026-12-05"].life).toEqual({ "l-trading": true, "l-bul": true }); // weekend check-off kept
    expect(n.lifeItems.find((i) => i.id === "l-cold")?.active).toBe(false);
    expect(n.lifeItems.find((i) => i.id === "l-selfimage")?.private).toBe(true);
    // every old item id is still present
    for (const i of (input.lifeItems as { id: string }[])) expect(n.lifeItems.some((x) => x.id === i.id)).toBe(true);
  });
  it("makes Day trading and Breakup Lounge work weekday-only, and keeps a custom item", () => {
    const input = rev5();
    (input.lifeItems as unknown[]).push({ id: "l-custom", label: "Walk the dog", active: true });
    const n = normalizeData(input);
    expect(n.lifeItems.find((i) => i.id === "l-trading")?.days).toEqual([1, 2, 3, 4]);
    expect(n.lifeItems.find((i) => i.id === "l-bul")?.days).toBeUndefined();
    expect(n.lifeItems.find((i) => i.id === "l-custom")).toMatchObject({ label: "Walk the dog", active: true });
    expect(n.lifeItems.find((i) => i.id === "l-custom")?.days).toBeUndefined();
  });
  it("is idempotent", () => {
    const once = normalizeData(rev5());
    const twice = normalizeData(JSON.parse(JSON.stringify(once)));
    expect(twice).toEqual(once);
    expect(normalizeData(JSON.parse(JSON.stringify(twice)))).toEqual(once);
  });
  it("keeps a valid saved resetStart and repairs a bad one", () => {
    const a = rev5();
    (a.settings as unknown as Record<string, unknown>).resetStart = "2026-12-14";
    expect(normalizeData(a).settings.resetStart).toBe("2026-12-14");
    (a.settings as unknown as Record<string, unknown>).resetStart = "nope";
    expect(normalizeData(a).settings.resetStart).toBe(RESET_START_DEFAULT);
  });
  it("preserves a user's turned-off new item and own day edits on re-normalize", () => {
    const once = normalizeData(rev5());
    once.lifeItems.find((i) => i.id === "l-cook")!.active = false;
    once.lifeItems.find((i) => i.id === "l-trading")!.days = [1, 3];
    const again = normalizeData(JSON.parse(JSON.stringify(once)));
    expect(again.lifeItems.find((i) => i.id === "l-cook")?.active).toBe(false);
    expect(again.lifeItems.find((i) => i.id === "l-trading")?.days).toEqual([1, 3]);
  });
  it("brand-new users get the same list", () => {
    expect(normalizeData(null).lifeItems.map((i) => i.id)).toEqual(LIFE_ITEMS.map((i) => i.id));
  });
});

describe("day applicability", () => {
  const d = createDefaultData();
  const item = (id: string) => d.lifeItems.find((i) => i.id === id)!;
  it("Day trading is Mon to Thu only; Breakup Lounge work applies every day, including Saturday and Sunday", () => {
    expect([MON, TUE, THU].every((k) => lifeItemApplies(d, item("l-trading"), k))).toBe(true);
    expect(lifeItemApplies(d, item("l-trading"), FRI)).toBe(false);
    expect(lifeItemApplies(d, item("l-trading"), SAT)).toBe(false);
    expect(lifeItemApplies(d, item("l-trading"), SUN)).toBe(false);
    expect([MON, TUE, THU, FRI, SAT, SUN].every((k) => lifeItemApplies(d, item("l-bul"), k))).toBe(true);
    expect(d.lifeItems.find((i) => i.id === "l-bul")?.days).toBeUndefined();
  });
  it("weekday items show only on their day", () => {
    expect(lifeItemApplies(d, item("l-dict"), THU)).toBe(true);
    expect(lifeItemApplies(d, item("l-dict"), FRI)).toBe(false);
    expect(lifeItemApplies(d, item("l-payday"), FRI)).toBe(true);
    expect(lifeItemApplies(d, item("l-payday"), THU)).toBe(false);
    expect(lifeItemApplies(d, item("l-grounding"), SAT)).toBe(true);
    expect(lifeItemApplies(d, item("l-grounding"), SUN)).toBe(false);
    expect(lifeItemApplies(d, item("l-church"), SUN)).toBe(true);
    expect(lifeItemApplies(d, item("l-reflect"), SUN)).toBe(true);
    expect(lifeItemApplies(d, item("l-reflect"), MON)).toBe(false);
  });
  it("reset items start on the reset date; neck stretch stays daily", () => {
    expect(lifeItemApplies(d, item("l-bible"), "2026-12-06")).toBe(false);
    expect(lifeItemApplies(d, item("l-bible"), MON)).toBe(true);
    for (const k of ["2026-12-06", MON, SAT, SUN]) {
      expect(lifeItemApplies(d, item("l-neck"), k)).toBe(true);
    }
  });
  it("Cold plunge applies only on Monday, Tuesday, Wednesday and Saturday", () => {
    expect(lifeItemApplies(d, item("l-cold"), MON)).toBe(true);
    expect(lifeItemApplies(d, item("l-cold"), TUE)).toBe(true);
    expect(lifeItemApplies(d, item("l-cold"), "2026-12-09")).toBe(true); // Wed
    expect(lifeItemApplies(d, item("l-cold"), SAT)).toBe(true);
    expect(lifeItemApplies(d, item("l-cold"), THU)).toBe(false);
    expect(lifeItemApplies(d, item("l-cold"), FRI)).toBe(false);
    expect(lifeItemApplies(d, item("l-cold"), SUN)).toBe(false);
    expect(d.lifeItems.find((i) => i.id === "l-cold")?.days).toEqual([1, 2, 3, 6]);
  });
  it("completion counts new items only on days they apply", () => {
    // Before the reset: 8 always-on items (7 daily + BUL every day; cold plunge is Mon/Tue/Wed/Sat) + trading Mon-Thu
    expect(lifeSummary(d, undefined, "2026-12-06").total).toBe(8); // Sunday: 7 + BUL, no trading/cold
    expect(lifeSummary(d, undefined, "2026-12-03").total).toBe(9); // Thursday: 7 + trading + BUL, no cold, no run
    // Reset days: 7 daily + BUL + 9 daily reset = 17; + cold Mon/Tue/Wed/Sat; + trading Mon-Thu; + dict Mon-Thu; + run Mon/Wed/Fri; + payday Fri + grounding Sat + church/reflection Sun
    expect(lifeSummary(d, undefined, TUE).total).toBe(17 + 1 + 1 + 1); // Tue: cold, trading, dict (BUL in the 17)
    expect(lifeSummary(d, undefined, MON).total).toBe(17 + 1 + 1 + 1 + 1); // + run
    expect(lifeSummary(d, undefined, FRI).total).toBe(17 + 1 + 1); // payday + run (no trading, no dict, no cold)
    expect(lifeSummary(d, undefined, SAT).total).toBe(17 + 1 + 1); // cold + grounding
    expect(lifeSummary(d, undefined, SUN).total).toBe(17 + 2); // church + reflection, no cold
  });
  it("a past weekend check-off is kept but not counted on a day the item doesn't apply", () => {
    const n = normalizeData(rev5());
    const sat = lifeSummary(n, n.days["2026-12-05"], "2026-12-05");
    expect(sat.done).toBe(1); // Breakup Lounge work now applies on Saturday; the check-off is kept
    expect(sat.total).toBe(8); // cold plunge was turned off in this saved store; BUL applies daily
    expect(n.days["2026-12-05"].life?.["l-trading"]).toBe(true);
  });
  it("every item done on a day completes it", () => {
    const life = Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true]));
    expect(lifeSummary(d, { ...emptyDay(), life, run: true }, FRI).status).toBe("complete");
    expect(lifeSummary(d, { ...emptyDay(), life }, SUN).status).toBe("complete");
  });
});

describe("Day X of 90", () => {
  const d = createDefaultData();
  it("counts from the reset start date", () => {
    expect(resetStatus(d, MON)).toMatchObject({ state: "active", day: 1, total: 90 });
    expect(resetStatus(d, "2026-12-08").day).toBe(2);
    expect(resetStatus(d, "2027-03-06")).toMatchObject({ state: "active", day: 90 });
    expect(resetStatus(d, "2027-03-07")).toMatchObject({ state: "done", day: 91 });
    expect(resetStatus(d, "2026-12-04")).toMatchObject({ state: "before", daysUntil: 3 });
  });
  it("is DST safe and follows an edited start date", () => {
    expect(resetStatus(d, "2027-03-14").day).toBe(98); // US DST starts Mar 14 2027
    const e = createDefaultData();
    e.settings.resetStart = "2026-12-04";
    expect(resetStatus(e, "2026-12-04").day).toBe(1);
    expect(resetStatus(e, "2027-03-03").day).toBe(90);
  });
  it("marks Day 1, 30, 60 and 90 check-ins", () => {
    expect(resetDate(d, 1)).toBe("2026-12-07");
    expect(resetDate(d, 30)).toBe("2027-01-05");
    expect(resetDate(d, 60)).toBe("2027-02-04");
    expect(resetDate(d, 90)).toBe("2027-03-06");
    expect(resetMilestone(d, "2026-12-07")).toBe(1);
    expect(resetMilestone(d, "2027-01-05")).toBe(30);
    expect(resetMilestone(d, "2027-02-04")).toBe(60);
    expect(resetMilestone(d, "2027-03-06")).toBe(90);
    expect(resetMilestone(d, "2027-01-06")).toBeNull();
    expect(resetMilestone(d, "2026-12-03")).toBeNull();
    expect(resetMilestone(d, "2027-03-31")).toBeNull();
  });
});

describe("weekly schedule", () => {
  const d = createDefaultData();
  it("every day 0-6 opens with the five 7:00–7:20 lines (wake, pray, morning supplements, verse, Mirroring), with no alternate wake time, including Start today and a changed reset start", () => {
    const plans = weekPlan(d, MON);
    for (const p of plans) {
      expect(p.morning.slice(0, 5)).toEqual(OPENING_LINES);
      expect(p.morning[0]).toBe("7:00 AM Wake up, wash face and brush teeth");
      expect(p.morning[1]).toBe("7:05 AM Pray (5 min minimum), pray for others");
      expect(p.morning[2]).toBe("7:10 AM Morning supplements (including Adderall and Armour Thyroid)");
      expect(p.morning[3]).toBe("7:15 AM Bible verse for the day");
      expect(p.morning[4]).toBe("7:20 AM Mirroring (5 min minimum): look in the mirror, affirmations, talk to yourself, stand in the Superman position");
      expect(p.morning[4].startsWith("7:20 AM Mirroring")).toBe(true);
      expect(p.morning.some((s) => s.includes("Peptides and morning supplements"))).toBe(false);
    }
    expect(plans.map((p) => p.morning[0])).toEqual(Array(7).fill(WAKE_LINE));
    const started = createDefaultData();
    started.settings.resetStart = MON; // Start today on Day 1
    const later = createDefaultData();
    later.settings.resetStart = "2026-12-21";
    later.settings.weighInWeekday = 0; // Sunday, must not change the opening lines
    for (const data of [d, started, later]) {
      for (const from of [MON, "2026-12-04", "2026-12-21", "2027-03-07"]) {
        for (const p of weekPlan(data, from)) {
          expect(p.morning.slice(0, 5)).toEqual(OPENING_LINES);
        }
        for (let wd = 0; wd <= 6; wd++) {
          expect(dayPlan(data, wd, data.workouts[0]).morning.slice(0, 5)).toEqual(OPENING_LINES);
          expect(weekdayMorning(wd).slice(0, 5)).toEqual(OPENING_LINES);
        }
      }
    }
    const allMorning = [d, started, later].flatMap((data) => weekPlan(data, MON).flatMap((p) => p.morning)).join("\n");
    expect(allMorning).not.toMatch(/6:00 AM Wake|6:15 AM Wake|6:30 AM Wake|7:15 AM Wake|7:30 AM Wake|5:45 AM|wake up naturally|alarm 8:00/i);
  });
  it("matches the approved weekday mornings, Friday beach run, and weekend park-run layout", () => {
    const plan = weekPlan(d, MON);
    expect(plan.map((p) => p.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(plan[1].morning).toEqual(weekdayMorning(1));
    expect(plan[1].morning).toContain("8:10 AM Cold plunge");
    expect(plan[1].morning).toContain(MONDAY_SHOWER);
    expect(plan[1].morning).toContain("7:25 AM 1 page of Bible");
    expect(plan[1].morning).toContain("7:35 AM Peptides");
    expect(plan[1].morning).not.toContain("Peptides and morning supplements");
    expect(plan[1].morning).toContain("9:00 to 11:00 AM Day trading, done by 11");
    expect(plan[1].morning).toContain("11:00 AM Red light therapy mask");
    expect(plan[2].morning).toEqual(weekdayMorning(2));
    expect(plan[2].morning).toContain("8:20 AM Shower");
    expect(plan[3].morning).toContain("8:10 AM Cold plunge");
    expect(plan[4].morning).toEqual(weekdayMorning(4));
    expect(plan[4].morning).toContain("8:10 AM Shower");
    expect(plan[4].morning.some((s) => s.includes("Cold plunge"))).toBe(false);
    expect(plan[5].morning).toEqual(FRIDAY_MORNING);
    expect(plan[5].morning).toContain(MIRRORING_LINE);
    expect(plan[5].morning).toContain("7:25 AM Morning drink (water with lemon or lime + creatine, aminos optional, no food), get dressed and ready");
    expect(plan[5].morning).toContain("8:10 AM Run at Key Biscayne or Miami Beach, your pick");
    expect(plan[5].morning).toContain("Rinse off, breakfast at a spot near the beach (no time limit)");
    expect(plan[5].morning).toContain("Anytime Friday: Trading profits payday");
    expect(plan[5].morning.some((s) => /Drive home|cold lunch|lunch only|Sit-down breakfast|from the heart|\bsun\b|tanning|Beach block/i.test(s))).toBe(false);
    expect(plan[5].afternoon).toEqual(["Rest of the day: Breakup Lounge work (no end time)"]);
    expect(plan[5].afternoon.includes("Run")).toBe(false);
    expect(plan[5].evening).toEqual([QUIET_TIME_BEFORE_BED]);
    expect(plan[6].morning).toEqual(SATURDAY_MORNING);
    expect(plan[6].morning).toContain("Run at the beach, Amelia Earhart Park or Peacock Park (your pick, no time crunch)");
    expect(plan[6].morning).toContain("Cold plunge (after the run)");
    expect(plan[6].afternoon).toEqual(WEEKEND_AFTERNOON);
    expect(plan[6].afternoon).toContain(OPTIONAL_OFFSITE);
    expect(plan[6].afternoon[0]).toBe(REST_OF_DAY_BUL);
    expect(plan[6].evening).toEqual([QUIET_TIME_BEFORE_BED_WEEKEND]);
    expect(plan[0].morning).toEqual(SUNDAY_MORNING);
    expect(plan[0].morning).toContain("Church");
    expect(plan[0].afternoon).toEqual(WEEKEND_AFTERNOON);
    expect(plan[0].evening).toEqual(["Weekly reflection (journal entry)", QUIET_TIME_BEFORE_BED_WEEKEND]);
    expect(plan[3].evening).toEqual(["Learn 1 new dictionary word", QUIET_TIME_BEFORE_BED]);
  });
  it("matches the approved afternoon layout, workouts by rotation", () => {
    const plan = weekPlan(d, MON);
    expect(plan[1].afternoon[0]).toBe("Next workout in rotation: Day 1, Glutes + Quads + Lower Abs");
    expect(plan[1].afternoon).toEqual([plan[1].afternoon[0], "Run", "Breakup Lounge work"]);
    expect(plan[2].afternoon).toEqual([plan[2].afternoon[0], "Breakup Lounge work"]); // Tue: no run
  });
  it("the next workout follows completion, not the weekday", () => {
    const e = createDefaultData();
    e.days["2026-12-06"] = { ...emptyDay(), workout: { kind: "workout", workoutId: "w1", status: "completed", sets: {} } };
    expect(dayPlan(e, 2, e.workouts[1]).afternoon[0]).toContain("Day 2");
    expect(weekPlan(e, MON)[3].afternoon[0]).toContain("Day 2");
  });
});

describe("monthly laser facial", () => {
  it("is on the 1st of every month of the reset and one-tap checkable that day", () => {
    const d = createDefaultData();
    for (const k of ["2026-12-01", "2027-01-01", "2027-02-01", "2027-03-01"]) {
      expect(laserDate(d, k)).toBe(k);
      expect(laserVisible(d, k)).toBe(true);
    }
    expect(laserVisible(d, "2027-01-02")).toBe(true); // stays until done
    d.laserDone["2027-01"] = "2027-01-01";
    expect(laserVisible(d, "2027-01-02")).toBe(false);
    expect(laserVisible(d, "2027-01-01")).toBe(true);
  });
});
