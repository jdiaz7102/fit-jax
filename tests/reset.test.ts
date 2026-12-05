import { describe, expect, it } from "vitest";
import { createDefaultData, DATA_REV, LIFE_ITEMS, RESET_START_DEFAULT } from "@/lib/defaults";
import { normalizeData } from "@/lib/normalize";
import { emptyDay } from "@/lib/completion";
import { laserDate, laserVisible, lifeItemApplies, lifeSummary } from "@/lib/life";
import { dayPlan, EARLY_MORNING_DAY, FRIDAY_MORNING_EARLY, FRIDAY_MORNING_SLEEP, MONDAY_SHOWER_EARLY, MONDAY_SHOWER_SLEEP, morningPhase, OPTIONAL_OFFSITE, resetDate, resetMilestone, resetStatus, REST_OF_DAY_BUL, SATURDAY_MORNING, SUNDAY_MORNING, weekdayMorning, WEEKEND_AFTERNOON, weekPlan } from "@/lib/reset";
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
    expect(DATA_REV).toBe(10);
    const n = normalizeData(rev5());
    expect(n.rev).toBe(10);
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

describe("morning phases", () => {
  const d = createDefaultData();
  const day14 = "2026-12-20"; // Sunday, Day 14
  const day15 = "2026-12-21"; // Monday, Day 15
  it("Phase 1 is Sleep-in weeks on Days 1 to 14, including before the reset starts", () => {
    expect(EARLY_MORNING_DAY).toBe(15);
    expect(morningPhase(d, "2026-12-04")).toMatchObject({ phase: 1, name: "Sleep-in weeks", phase2Date: day15 });
    expect(morningPhase(d, MON)).toMatchObject({ phase: 1, name: "Sleep-in weeks" });
    expect(morningPhase(d, day14)).toMatchObject({ phase: 1, name: "Sleep-in weeks" });
    expect(morningPhase(d, "2026-12-04").note).toMatch(/Early mornings start on Day 15, Dec 21/);
    expect(morningPhase(d, day14).note).toMatch(/Days 1 to 14/);
  });
  it("Phase 2 is Early mornings on Day 15 onward", () => {
    expect(morningPhase(d, day15)).toMatchObject({ phase: 2, name: "Early mornings", phase2Date: day15 });
    expect(morningPhase(d, "2027-03-06")).toMatchObject({ phase: 2, name: "Early mornings" });
    expect(morningPhase(d, "2027-03-07")).toMatchObject({ phase: 2 }); // after the reset
    expect(morningPhase(d, day15).note).toMatch(/Day 15 onward/);
  });
  it("follows an edited reset start date", () => {
    const e = createDefaultData();
    e.settings.resetStart = "2026-12-14";
    expect(morningPhase(e, "2026-12-27").phase).toBe(1); // Day 14
    expect(morningPhase(e, "2026-12-28").phase).toBe(2); // Day 15
    expect(morningPhase(e, "2026-12-28").phase2Date).toBe("2026-12-28");
  });
});

describe("weekly schedule", () => {
  const d = createDefaultData();
  const day14 = "2026-12-20";
  const day15 = "2026-12-21";
  it("Sleep-in weeks (Day 14) use the 7:30 timelines, including Thursday shower at 8:10 and Friday beach breakfast and payday", () => {
    expect(morningPhase(d, day14).phase).toBe(1);
    const plan = weekPlan(d, day14);
    expect(plan[1].morning).toEqual(weekdayMorning(1, 1));
    expect(plan[1].morning[0]).toBe("7:30 AM Wake up, pray, pray for others");
    expect(plan[1].morning).toContain("8:10 AM Cold plunge");
    expect(plan[1].morning).toContain(MONDAY_SHOWER_SLEEP);
    expect(plan[3].morning).toContain("8:10 AM Cold plunge");
    expect(plan[3].morning).toContain("8:20 AM Shower");
    expect(plan[4].morning).toEqual(weekdayMorning(4, 1));
    expect(plan[4].morning).toContain("8:10 AM Shower");
    expect(plan[4].morning.some((s) => s.includes("Cold plunge"))).toBe(false);
    expect(plan[5].morning).toEqual(FRIDAY_MORNING_SLEEP);
    expect(plan[5].morning).toContain("7:30 AM Wake up, pray, pray for others, morning drink: water with lemon or lime + creatine (aminos optional), no food");
    expect(plan[5].morning).toContain("8:30 AM Run (Friday run spot: Key Biscayne or Miami Beach, your pick), done by 10:30 at the latest");
    expect(plan[5].morning).toContain("After the run: Rinse off, back to the car, grab your stuff");
    expect(plan[5].morning).toContain("Then: Drive home, make a nice breakfast and eat (pray before I eat)");
    expect(plan[5].morning).toContain("Anytime Friday: Trading profits payday");
    expect(plan[5].morning.some((s) => /cold lunch|lunch only|Sit-down breakfast/i.test(s))).toBe(false);
    expect(plan[5].morning.some((s) => /\bsun\b|tanning|Beach block/i.test(s))).toBe(false);
    
    expect(plan[5].morning.some((s) => s.includes("Cold plunge"))).toBe(false);
    expect(plan[5].afternoon).toEqual(["Rest of the day: Breakup Lounge work (no end time)"]);
  });
  it("Early mornings (Day 15) use the 6:30 / 6:00 timelines, with Thursday shower at 7:55 and Friday beach breakfast and payday", () => {
    const plan = weekPlan(d, day15);
    expect(morningPhase(d, day15).phase).toBe(2);
    expect(plan.map((p) => p.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(plan[1].morning).toEqual(weekdayMorning(1, 2));
    expect(plan[1].morning[0]).toBe("6:30 AM Wake up, pray, pray for others");
    expect(plan[1].morning).toContain("7:55 AM Cold plunge");
    expect(plan[1].morning).toContain(MONDAY_SHOWER_EARLY);
    expect(plan[1].morning).toContain("9:00 to 11:00 AM Day trading, done by 11");
    expect(plan[2].morning).toEqual(weekdayMorning(2, 2));
    expect(plan[2].morning).toContain("8:05 AM Shower");
    expect(plan[4].morning).toEqual(weekdayMorning(4, 2));
    expect(plan[4].morning).toContain("7:55 AM Shower");
    expect(plan[4].morning.some((s) => s.includes("Cold plunge"))).toBe(false);
    expect(plan[4].afternoon.includes("Cold plunge")).toBe(false);
    expect(plan[5].morning).toEqual(FRIDAY_MORNING_EARLY);
    expect(plan[5].morning).toContain("6:00 AM Wake up, pray, pray for others, morning drink: water with lemon or lime + creatine (aminos optional), no food");
    expect(plan[5].morning).toContain("7:00 AM Run (Friday run spot: Key Biscayne or Miami Beach, your pick). Wrap between 7 and 8; 8 to 9 is optional. Done by 9:00 at the latest");
    expect(plan[5].morning).toContain("After the run: Rinse off, back to the car, grab your stuff");
    expect(plan[5].morning).toContain("Then: Drive home, make a nice breakfast and eat (pray before I eat)");
    expect(plan[5].morning).toContain("Anytime Friday: Trading profits payday");
    expect(plan[5].morning.some((s) => /cold lunch|lunch only|Sit-down breakfast|\bsun\b|tanning|Beach block/i.test(s))).toBe(false);
    expect(plan[5].morning.some((s) => s.includes("Day trading"))).toBe(false);
    expect(plan[5].morning.some((s) => s.includes("Cold plunge"))).toBe(false);
    expect(plan[5].afternoon).toEqual(["Rest of the day: Breakup Lounge work (no end time)"]);
    expect(plan[5].afternoon.includes("Run")).toBe(false);
    expect(plan[5].evening).toEqual(["Free"]);
    expect(plan[6].morning).toEqual(SATURDAY_MORNING);
    expect(plan[6].morning).toContain("Run at a park of your choice: the beach, Amelia Earhart Park or Peacock Park, no time crunch (counts as grounding outdoors)");
    expect(plan[6].morning).toContain("Cold plunge (after the run)");
    expect(plan[6].afternoon).toEqual(WEEKEND_AFTERNOON);
    expect(plan[6].afternoon[0]).toBe(REST_OF_DAY_BUL);
    expect(plan[6].afternoon).toContain(OPTIONAL_OFFSITE);
    expect(plan[6].evening).toEqual([]);
    expect(plan[0].morning).toEqual(SUNDAY_MORNING);
    expect(plan[0].morning).toContain("Church");
    expect(plan[0].afternoon).toEqual(WEEKEND_AFTERNOON);
    expect(plan[0].afternoon).toContain(OPTIONAL_OFFSITE);
    expect(plan[0].evening).toEqual(["Weekly reflection (journal entry)"]);
    expect(plan[3].evening).toEqual(["Learn 1 new dictionary word"]);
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
