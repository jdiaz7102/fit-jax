import { describe, expect, it } from "vitest";
import { createDefaultData, DATA_REV, LIFE_ITEMS, RESET_START_DEFAULT } from "@/lib/defaults";
import { normalizeData } from "@/lib/normalize";
import { emptyDay } from "@/lib/completion";
import { lifeItemApplies, lifeSummary } from "@/lib/life";
import { BODY_CHECKIN_ITEM, BODY_CHECKIN_LABEL, BODY_CHECKIN_NOTE, BOOK_ITEM_LABEL, BUL_REST, BUL_WITH_OFFSITE, dayPlan, DICT_ITEM_LABEL, FACE_LASER_LABEL, isFaceLaserSunday, labels, MONDAY_SHOWER, NIGHT_ITEMS, NIGHT_ITEMS_MON_THU, openingItems, OPENING_LINES, QUIET_TIME_MON_THU_NIGHT_LABEL, ADDITIONAL_ITEMS, RESET_REMINDERS, resetDate, resetMilestone, resetStatus, RUN_SUBLINE, SUNDAY_NIGHT_ITEMS, PAY_SELF_LABEL, TRADING_LABEL, WAKE_LINE, weekPlan, wordOfWeekKey, wordOfWeekLine } from "@/lib/reset";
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
    expect(DATA_REV).toBe(18);
    const n = normalizeData(rev5());
    expect(n.rev).toBe(DATA_REV);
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
    expect(lifeItemApplies(d, item("l-payday"), THU)).toBe(true);
    expect(lifeItemApplies(d, item("l-payday"), FRI)).toBe(false);
    expect(lifeItemApplies(d, item("l-payday"), MON)).toBe(false);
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
    expect(lifeSummary(d, undefined, "2026-12-06").total).toBe(9); // Sunday: 8 daily (incl. Winning Streak) + BUL, no trading/cold
    expect(lifeSummary(d, undefined, "2026-12-03").total).toBe(10); // Thursday: 8 daily + trading + BUL, no cold, no run
    // Reset days: 8 daily (incl. Winning Streak) + BUL + 8 daily reset = 17; + cold Mon/Tue/Wed/Sat; + trading Mon-Thu; + dict Mon-Thu; + run Mon/Wed/Fri; + payday Thu + grounding Sat + church/reflection Sun
    expect(lifeSummary(d, undefined, TUE).total).toBe(17 + 1 + 1 + 1); // Tue: cold, trading, dict (BUL in the 17)
    expect(lifeSummary(d, undefined, MON).total).toBe(17 + 1 + 1 + 1 + 1); // + run
    expect(lifeSummary(d, undefined, THU).total).toBe(17 + 1 + 1 + 1); // trading + dict + payday (no cold, no run)
    expect(lifeSummary(d, undefined, FRI).total).toBe(17 + 1); // run only (no payday, no trading, no dict, no cold)
    expect(lifeSummary(d, undefined, SAT).total).toBe(17 + 1 + 1); // cold + grounding
    expect(lifeSummary(d, undefined, SUN).total).toBe(17 + 2); // church + reflection, no cold
  });
  it("a past weekend check-off is kept but not counted on a day the item doesn't apply", () => {
    const n = normalizeData(rev5());
    const sat = lifeSummary(n, n.days["2026-12-05"], "2026-12-05");
    expect(sat.done).toBe(1); // Breakup Lounge work now applies on Saturday; the check-off is kept
    expect(sat.total).toBe(9); // cold plunge was turned off in this saved store; Winning Streak + BUL apply daily
    expect(n.days["2026-12-05"].life?.["l-trading"]).toBe(true);
  });
  it("every item done on a day completes it", () => {
    const life = Object.fromEntries(LIFE_ITEMS.map((i) => [i.id, true]));
    const win = { life, winningNote: "a win" };
    expect(lifeSummary(d, { ...emptyDay(), ...win, run: true }, FRI).status).toBe("complete");
    expect(lifeSummary(d, { ...emptyDay(), ...win }, SUN).status).toBe("complete");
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
  it("every day 0-6 morning opens with Wake up at 7, Wash, Pray, supplements, verse, and Mirroring, with no alternate wake time, including Start today and a changed reset start", () => {
    const plans = weekPlan(d, MON);
    const expectOpening = (morning: ReturnType<typeof dayPlan>["morning"], data: typeof d, weekday: number) => {
      const opening = openingItems(data, weekday);
      expect(labels(morning).slice(0, opening.length)).toEqual(labels(opening));
      expect(morning[0].label).toBe("Wake up at 7");
      expect(morning[1].label).toBe("Wash up");
      expect(morning[2].label).toBe("Pray");
      expect(morning[3].label).toBe("Take your supplements, with Adderall, Armour Thyroid, peptides, and creatine");
      if (weekday === data.settings.weighInWeekday) {
        expect(morning[4]).toMatchObject({ id: "s-body-checkin", label: BODY_CHECKIN_LABEL, sub: BODY_CHECKIN_NOTE });
        expect(morning[5].label).toBe("Read Bible verse for the day");
        expect(morning[6].label).toBe("Mirroring");
      } else {
        expect(morning.some((i) => i.id === "s-body-checkin" || i.id === "s-weighin")).toBe(false);
        expect(morning[4].label).toBe("Read Bible verse for the day");
        expect(morning[5].label).toBe("Mirroring");
      }
    };
    for (const p of plans) expectOpening(p.morning, d, p.weekday);
    expect(plans.map((p) => p.morning[0].label)).toEqual(Array(7).fill(WAKE_LINE));
    const started = createDefaultData();
    started.settings.resetStart = MON;
    const later = createDefaultData();
    later.settings.resetStart = "2026-12-21";
    later.settings.weighInWeekday = 0;
    for (const data of [d, started, later]) {
      for (const from of [MON, "2026-12-04", "2026-12-21", "2027-03-07"]) {
        for (const p of weekPlan(data, from)) {
          expectOpening(p.morning, data, p.weekday);
        }
        for (let wd = 0; wd <= 6; wd++) {
          expectOpening(dayPlan(data, wd, data.workouts[0]).morning, data, wd);
        }
      }
    }
    const allMorning = [d, started, later].flatMap((data) => weekPlan(data, MON).flatMap((p) => labels(p.morning))).join("\n");
    expect(allMorning).not.toMatch(/6:00 AM Wake|6:15 AM Wake|6:30 AM Wake|7:15 AM Wake|7:30 AM Wake|5:45 AM|wake up naturally|alarm 8:00|from the heart|Superman|5 min minimum|pray for others/i);
  });
  it("matches the approved Mon-Thu, Friday, and weekend MORNING and NIGHT lists", () => {
    const plan = weekPlan(d, MON);
    expect(plan.map((p) => p.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    const mon = plan[1];
    expect(labels(mon.morning)).toHaveLength(21);
    expect(mon.morning[4]).toMatchObject({ id: "s-body-checkin", label: BODY_CHECKIN_LABEL, sub: BODY_CHECKIN_NOTE });
    expect(mon.morning.map((i) => i.id).indexOf("s-cold")).toBe(9);
    expect(mon.morning.find((i) => i.id === "s-shower")?.label).toBe("Shower");
    expect(mon.morning.some((i) => i.id === "s-weighin")).toBe(false);
    expect(labels(mon.morning)).toContain("1 page of Bible");
    expect(labels(mon.morning)).toContain("Stretch (30 min)");
    expect(labels(mon.morning)).toContain("Neck work (10 min)");
    expect(labels(mon.morning)).toContain("Exfoliate feet");
    expect(labels(mon.morning)).toContain("Cold plunge");
    expect(labels(mon.morning)).toContain(TRADING_LABEL);
    expect(mon.morning.find((i) => i.id === "s-workout")?.label).toContain("Work out, no rush: Day 1, Glutes + Quads + Lower Abs");
    expect(mon.morning.find((i) => i.id === "s-workout")?.sub).toBe(RUN_SUBLINE);
    expect(mon.morning.find((i) => i.id === "s-workout")?.kind).toBe("workout");
    expect(labels(mon.morning).slice(-3)).toEqual(["Come home, cook and eat", DICT_ITEM_LABEL, BUL_REST]);
    expect(labels(mon.night)).toEqual(labels(NIGHT_ITEMS_MON_THU));
    expect(mon.night).toHaveLength(4);
    expect(mon.night[1].label).toBe(BOOK_ITEM_LABEL);
    expect(mon.night[2].label).toBe(QUIET_TIME_MON_THU_NIGHT_LABEL);
    expect(plan[2].morning.find((i) => i.id === "s-shower")?.label).toBe("Shower");
    expect(labels(plan[3].morning)).toContain("Cold plunge");
    const thu = plan[4];
    expect(labels(thu.morning)).toHaveLength(20);
    expect(thu.morning.some((i) => i.id === "s-cold")).toBe(false);
    expect(thu.morning.find((i) => i.id === "s-shower")?.label).toBe("Shower");
    expect(thu.morning.find((i) => i.id === "s-workout")?.sub).toBeUndefined();
    const thuTrade = thu.morning.findIndex((i) => i.id === "s-trading");
    expect(thu.morning[thuTrade].label).toBe(TRADING_LABEL);
    expect(thu.morning[thuTrade + 1].label).toBe(PAY_SELF_LABEL);
    expect(labels(thu.morning).slice(-3)).toEqual(["Come home, cook and eat", DICT_ITEM_LABEL, BUL_REST]);
    expect(labels(thu.night)).toEqual(labels(NIGHT_ITEMS_MON_THU));
    expect(plan[1].morning.some((i) => i.id === "s-payday")).toBe(false);
    expect(plan[2].morning.some((i) => i.id === "s-payday")).toBe(false);
    expect(plan[3].morning.some((i) => i.id === "s-payday")).toBe(false);
    const fri = plan[5];
    expect(labels(fri.morning)).toEqual([
      ...OPENING_LINES,
      "Lime or lemon water (aminos optional, no food)",
      "Beach run",
      "Neck work (10 min)",
      "Exfoliate feet",
      "Breakfast date",
      BUL_REST,
    ]);
    expect(fri.morning).toHaveLength(12);
    expect(fri.morning.some((i) => i.id === "s-payday" || /payday|Pay self/i.test(i.label))).toBe(false);
    expect(fri.morning.find((i) => i.id === "s-beach-run")?.label).toBe("Beach run");
    expect(fri.morning.find((i) => i.id === "s-beach-run")?.sub).toBeUndefined();
    expect(fri.morning.some((i) => i.id === "s-run" || i.id === "s-rinse" || i.id === "s-dress")).toBe(false);
    expect(labels(fri.night)).toEqual(labels(NIGHT_ITEMS_MON_THU));
    expect(fri.night).toHaveLength(4);
    expect(fri.night[1].label).toBe(BOOK_ITEM_LABEL);
    expect(fri.night[2].label).toBe(QUIET_TIME_MON_THU_NIGHT_LABEL);
    const sat = plan[6];
    expect(labels(sat.morning)).toEqual([
      ...OPENING_LINES,
      "Run outdoors",
      "Cold plunge after the run",
      "Neck work (10 min)",
      "Exfoliate feet",
      "Cook and eat",
      BUL_WITH_OFFSITE,
    ]);
    expect(sat.morning).toHaveLength(12);
    expect(sat.morning.some((i) => i.label === "Head home")).toBe(false);
    expect(labels(sat.night)).toEqual(labels(NIGHT_ITEMS));
    expect(sat.night).toHaveLength(4);
    expect(sat.night[1].label).toBe(BOOK_ITEM_LABEL);
    const sun = plan[0];
    expect(labels(sun.morning)).toEqual([
      ...OPENING_LINES,
      "Run outdoors",
      "Neck work (10 min)",
      "Exfoliate feet",
      "Nice breakfast",
      "Church",
      FACE_LASER_LABEL, // week of MON 2026-12-07 includes the 6-week anchor Sunday Dec 6
      BUL_WITH_OFFSITE,
    ]);
    expect(sun.morning).toHaveLength(13);
    expect(sun.morning.some((i) => i.label === "Head home" || i.id === "s-head-home")).toBe(false);
    expect(sun.morning.find((i) => i.id === "s-exfoliate")?.sub).toBe("once you're back home");
    expect(sun.morning.some((i) => i.id === "s-cold")).toBe(false);
    expect(labels(sun.night)).toEqual(labels(SUNDAY_NIGHT_ITEMS));
    expect(sun.night).toHaveLength(5);
    expect(sun.night[0].kind).toBe("reflection");
    expect(sun.night[2].label).toBe(BOOK_ITEM_LABEL);
    expect(sun.night.map((i) => i.id)).toEqual(["s-reflection", "s-night-pep", "s-book", "s-quiet", "s-sleep"]);
    expect(plan.every((p) => p.night.some((i) => i.id === "s-book" && i.label === BOOK_ITEM_LABEL))).toBe(true);
    expect(plan.every((p) => labels(p.morning).includes("Neck work (10 min)") && labels(p.morning).includes("Exfoliate feet"))).toBe(true);
    expect(plan.every((p) => !("alsoToday" in p) || !(p as { alsoToday?: unknown }).alsoToday)).toBe(true);
    const normalSun = weekPlan(d, SUN)[0];
    expect(normalSun.date).toBe("2026-12-13");
    expect(labels(normalSun.morning)).toEqual([
      ...OPENING_LINES,
      "Run outdoors",
      "Neck work (10 min)",
      "Exfoliate feet",
      "Nice breakfast",
      "Church",
      BUL_WITH_OFFSITE,
    ]);
    expect(normalSun.morning).toHaveLength(12);
    expect(labels(normalSun.morning)).not.toContain(FACE_LASER_LABEL);
    expect(normalSun.morning.some((i) => i.label === "Head home")).toBe(false);
    expect(normalSun.morning.find((i) => i.id === "s-exfoliate")?.sub).toBe("once you're back home");
    expect(plan.every((p) => !p.morning.some((i) => i.id === "s-weighin"))).toBe(true);
  });
  it("puts the weekly body check-in after supplements on the weigh-in weekday only, and shower is always plain Shower", () => {
    const data = createDefaultData();
    const mon = dayPlan(data, 1, data.workouts[0]);
    expect(mon.morning[3].id).toBe("s-supps");
    expect(mon.morning[4]).toEqual(BODY_CHECKIN_ITEM);
    expect(mon.morning[5].label).toBe("Read Bible verse for the day");
    expect(mon.morning.find((i) => i.id === "s-shower")?.label).toBe(MONDAY_SHOWER);
    expect(mon.morning.some((i) => i.id === "s-weighin")).toBe(false);
    for (const wd of [0, 2, 3, 4, 5, 6]) {
      const p = dayPlan(data, wd, data.workouts[0]);
      expect(p.morning.some((i) => i.id === "s-body-checkin" || i.id === "s-weighin")).toBe(false);
      const shower = p.morning.find((i) => i.id === "s-shower");
      if (shower) expect(shower.label).toBe("Shower");
    }
    data.settings.weighInWeekday = 0;
    const sun = dayPlan(data, 0, data.workouts[0], "2026-12-13");
    expect(sun.morning[3].id).toBe("s-supps");
    expect(sun.morning[4]).toEqual(BODY_CHECKIN_ITEM);
    expect(sun.morning[5].label).toBe("Read Bible verse for the day");
    expect(sun.morning.some((i) => i.id === "s-weighin")).toBe(false);
    expect(dayPlan(data, 1, data.workouts[0]).morning.some((i) => i.id === "s-body-checkin")).toBe(false);
    data.settings.weighInWeekday = 5;
    const fri = dayPlan(data, 5, data.workouts[0]);
    expect(fri.morning[3].id).toBe("s-supps");
    expect(fri.morning[4]).toEqual(BODY_CHECKIN_ITEM);
    expect(fri.morning).toHaveLength(13);
  });
  it("shows Face laser every 6 weeks on Sundays, anchored at 2026-12-06, and not on other Sundays or first-of-month dates", () => {
    for (const date of ["2026-12-06", "2027-01-17", "2027-02-28", "2027-04-11", "2027-05-23"]) {
      expect(isFaceLaserSunday(date)).toBe(true);
      const sun = weekPlan(d, date)[0];
      expect(sun.date).toBe(date);
      expect(labels(sun.morning)).toContain(FACE_LASER_LABEL);
      const churchIdx = sun.morning.findIndex((i) => i.id === "s-church");
      expect(sun.morning[churchIdx + 1].id).toBe("s-laser");
    }
    for (const date of ["2027-01-03", "2027-02-07", "2027-03-01", "2026-12-13", "2026-11-22"]) {
      expect(isFaceLaserSunday(date)).toBe(false);
    }
    expect(labels(weekPlan(d, "2027-01-03")[0].morning)).not.toContain(FACE_LASER_LABEL);
    expect(labels(weekPlan(d, "2027-02-07")[0].morning)).not.toContain(FACE_LASER_LABEL);
    // Mar 1 2027 is a Monday; that week's Sunday is Feb 28, which is a laser Sunday.
    expect(weekPlan(d, "2027-03-01")[0].date).toBe("2027-02-28");
    expect(labels(weekPlan(d, "2027-03-01")[0].morning)).toContain(FACE_LASER_LABEL);
  });
  it("keys Word of the week by Monday: Sun Dec 13 maps to Mon Dec 7, and Mon Dec 14 starts a new week", () => {
    expect(wordOfWeekKey("2026-12-13")).toBe("2026-12-07");
    expect(wordOfWeekKey("2026-12-07")).toBe("2026-12-07");
    expect(wordOfWeekKey("2026-12-14")).toBe("2026-12-14");
    const data = createDefaultData();
    data.wordOfWeek["2026-12-07"] = { word: "grace", meaning: "undeserved favor" };
    expect(wordOfWeekLine(data, "2026-12-13")).toBe("Word of the week: grace — undeserved favor");
    expect(wordOfWeekLine(data, "2026-12-14")).toBeUndefined();
    const mon = dayPlan(data, 1, data.workouts[0], "2026-12-07");
    expect(mon.morning.find((i) => i.id === "s-dict")?.sub).toBe("Word of the week: grace — undeserved favor");
    expect(mon.morning.find((i) => i.id === "s-bul")?.sub).toBe("Word of the week: grace — undeserved favor");
  });
  it("shows the same standing reminders every day, not as checklist items", () => {
    expect(RESET_REMINDERS).toEqual(["Pray before you eat (every time you eat)", "Be aware of your posture"]);
  });
  it("Additional extras are Walk-free: Pickleball, Sports, Run, Scenic walk, Chill — unnumbered and not in progress", () => {
    expect(ADDITIONAL_ITEMS.map((i) => i.label)).toEqual(["Pickleball", "Sports", "Run", "Scenic walk", "Chill"]);
    expect(ADDITIONAL_ITEMS.map((i) => i.id)).toEqual(["a-pickleball", "a-sports", "a-run", "a-scenic-walk", "a-chill"]);
  });
  it("Pickleball appears only in Additional, never in numbered MORNING/NIGHT lists or reminders", () => {
    const d = createDefaultData();
    for (const p of weekPlan(d, MON)) {
      const numbered = [...labels(p.morning), ...labels(p.night), ...(p.morning.flatMap((i) => (i.sub ? [i.sub] : [])))];
      expect(numbered.some((s) => /pickleball/i.test(s))).toBe(false);
    }
    expect(RESET_REMINDERS.some((s) => /pickleball/i.test(s))).toBe(false);
    expect(ADDITIONAL_ITEMS.some((i) => i.id === "a-pickleball" && i.label === "Pickleball")).toBe(true);
  });
  it("no MORNING or NIGHT item text has a clock time except Wake up at 7", () => {
    const clock = /(?:\b(?:1[0-2]|[1-9])(?::[0-5]\d)?\s*(?:AM|PM)\b)|(?:\b(?:[01]?\d|2[0-3]):[0-5]\d\b)|(?:\b\d{1,2}\s*(?:to|–|-)\s*\d{1,2}\b)|(?:~\s*\d{1,2})/i;
    const d = createDefaultData();
    for (const p of weekPlan(d, MON)) {
      for (const item of [...p.morning, ...p.night]) {
        if (item.id === "s-wake") {
          expect(item.label).toBe("Wake up at 7");
          continue;
        }
        const text = [item.label, item.sub ?? ""].join(" ");
        expect(text, text).not.toMatch(clock);
      }
    }
  });
  it("the next workout follows completion, not the weekday", () => {
    const e = createDefaultData();
    e.days["2026-12-06"] = { ...emptyDay(), workout: { kind: "workout", workoutId: "w1", status: "completed", sets: {} } };
    expect(dayPlan(e, 2, e.workouts[1]).morning.find((i) => i.id === "s-workout")?.label).toContain("Day 2");
    expect(weekPlan(e, MON)[3].morning.find((i) => i.id === "s-workout")?.label).toContain("Day 2");
  });
});

describe("monthly laser facial", () => {
  it("is no longer a Daily Life item; Face laser every 6 weeks is the only laser item", () => {
    const d = createDefaultData();
    expect(d.lifeItems.some((i) => /laser/i.test(i.id) || /laser/i.test(i.label))).toBe(false);
    expect(d.settings.laserReminderEnabled).toBe(false);
    expect(FACE_LASER_LABEL).toBe("Face laser (every 6 weeks)");
    expect(isFaceLaserSunday("2026-12-06")).toBe(true);
  });
});
