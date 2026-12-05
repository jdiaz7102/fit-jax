import { describe, expect, it } from "vitest";
import { createDefaultData } from "@/lib/defaults";
import { emptyDay } from "@/lib/completion";
import { dueReminders, formatTime, minutesOf } from "@/lib/reminders";
import { buildBackup, parseBackup } from "@/lib/backup";
import { parseTable } from "@/lib/csv";
import { monthGrid, isDateKey } from "@/lib/dates";

describe("reminders", () => {
  it("defaults include the 10 hydration times", () => {
    const d = createDefaultData();
    expect(d.reminders.filter((r) => r.kind === "hydration").map((r) => formatTime(r.time))).toEqual([
      "7:00 AM", "8:15 AM", "9:30 AM", "10:45 AM", "12:00 PM", "1:15 PM", "2:30 PM", "3:45 PM", "5:00 PM", "6:30 PM",
    ]);
  });
  it("nothing fires while notifications are off", () => {
    const d = createDefaultData();
    expect(dueReminders(d, "2026-12-03", 0, 24 * 60)).toEqual([]);
  });
  it("hydration reminders stop once the water goal is reached", () => {
    const d = createDefaultData();
    d.settings.notificationsEnabled = true;
    const due = (x = d) => dueReminders(x, "2026-12-03", minutesOf("08:14"), minutesOf("08:15"));
    expect(due().map((r) => r.id)).toEqual(["r-water-2"]);
    const day = emptyDay();
    day.servings = Array(10).fill(true);
    d.days["2026-12-03"] = day;
    expect(due()).toEqual([]);
    // meal reminders still fire
    expect(dueReminders(d, "2026-12-03", minutesOf("07:59"), minutesOf("08:00")).map((r) => r.kind)).toContain("meal");
  });
});

describe("backup", () => {
  it("round-trips data and rejects foreign files", () => {
    const d = createDefaultData();
    d.weights["2026-12-01"] = 158.4;
    d.peptideEntries.push({ id: "p", compound: "BPC-157", date: "2026-12-01", time: "08:00", amount: "1", unit: "unit", concentration: "", notes: "", createdAt: "" });
    const txt = JSON.stringify(buildBackup(d, { a: "data:image/png;base64,AAAA", bad: "javascript:x" }));
    const back = parseBackup(txt);
    expect(back.data.weights["2026-12-01"]).toBe(158.4);
    expect(back.data.peptideEntries).toHaveLength(1);
    expect(Object.keys(back.photos)).toEqual(["a"]);
    expect(JSON.parse(txt).app).toBe("JaxFit");
    expect(() => parseBackup("{}")).toThrow(/JaxFit backup/);
    expect(() => parseBackup("nope")).toThrow();
  });
  it("still imports backups that were exported as FIT JAX", () => {
    const d = createDefaultData();
    d.weights["2026-12-01"] = 158.4;
    const old = JSON.parse(JSON.stringify(buildBackup(d)));
    old.app = "FIT JAX";
    const back = parseBackup(JSON.stringify(old));
    expect(back.data.weights["2026-12-01"]).toBe(158.4);
    expect(back.data.rev).toBe(createDefaultData().rev);
  });
});

describe("helpers", () => {
  it("parses pasted CSV/TSV schedules", () => {
    const t = parseTable('Date,Compound,Note\n2026-12-01,"BPC-157","a, b"\n');
    expect(t.headers).toEqual(["Date", "Compound", "Note"]);
    expect(t.rows[0]).toEqual(["2026-12-01", "BPC-157", "a, b"]);
    expect(parseTable("A\tB\n1\t2").rows).toEqual([["1", "2"]]);
  });
  it("builds month grids", () => {
    const g = monthGrid(2026, 11, 0); // Dec 2026 starts Tuesday
    expect(g.slice(0, 3)).toEqual([null, null, "2026-12-01"]);
    expect(g.length % 7).toBe(0);
    expect(isDateKey("2026-02-30")).toBe(false);
  });
});

import { toEmbedUrl } from "@/lib/video";
describe("video links", () => {
  it("normalises YouTube links to nocookie embeds and rejects others", () => {
    expect(toEmbedUrl("https://www.youtube.com/watch?v=pUdIL5x0fWg")).toBe("https://www.youtube-nocookie.com/embed/pUdIL5x0fWg");
    expect(toEmbedUrl("https://youtu.be/pUdIL5x0fWg?t=3")).toBe("https://www.youtube-nocookie.com/embed/pUdIL5x0fWg");
    expect(toEmbedUrl("https://youtube.com/shorts/pUdIL5x0fWg")).toBe("https://www.youtube-nocookie.com/embed/pUdIL5x0fWg");
    expect(toEmbedUrl("https://vimeo.com/123456789")).toBe("https://player.vimeo.com/video/123456789");
    expect(toEmbedUrl("http://youtube.com/watch?v=pUdIL5x0fWg")).toBeNull();
    expect(toEmbedUrl("https://evil.example/watch?v=x")).toBeNull();
    expect(toEmbedUrl("javascript:alert(1)")).toBeNull();
  });
});

import { PEPTIDE_REMINDER_TEXT, peptideReminderDue, peptideReminderOn } from "@/lib/reminders";
import { normalizeData } from "@/lib/normalize";
describe("peptide log reminder", () => {
  it("defaults to off with an 8:00 AM time", () => {
    const d = createDefaultData();
    expect(d.settings.peptideReminderTime).toBe("08:00");
    expect(peptideReminderOn(d)).toBe(false);
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("09:00"))).toBe(false);
  });
  it("is due at/after the chosen time, once per day", () => {
    const d = createDefaultData();
    d.peptideReminderCompounds = ["BPC-157"];
    d.settings.peptideReminderTime = "08:30";
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("08:29"))).toBe(false);
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("08:30"))).toBe(true);
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("21:00"))).toBe(true);
    d.peptideReminderLastFired = "2026-12-03";
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("21:00"))).toBe(false);
    expect(peptideReminderDue(d, "2026-12-04", minutesOf("08:30"))).toBe(true);
  });
  it("ignores toggles for compounds no longer in the list", () => {
    const d = createDefaultData();
    d.peptideReminderCompounds = ["Removed"];
    expect(peptideReminderOn(d)).toBe(false);
  });
  it("is independent of the general reminders switch", () => {
    const d = createDefaultData();
    d.settings.notificationsEnabled = false;
    d.peptideReminderCompounds = ["GHK-Cu"];
    expect(peptideReminderDue(d, "2026-12-03", minutesOf("08:00"))).toBe(true);
  });
  it("uses neutral text with no compound names or amounts", () => {
    const d = createDefaultData();
    for (const c of d.peptideCompounds) expect(PEPTIDE_REMINDER_TEXT.toLowerCase()).not.toContain(c.toLowerCase());
    expect(PEPTIDE_REMINDER_TEXT).not.toMatch(/\d|mg|mcg|iu|dose/i);
  });
  it("is included in JSON export/import and normalised", () => {
    const d = createDefaultData();
    d.peptideReminderCompounds = ["BPC-157", "TB-500"];
    d.settings.peptideReminderTime = "21:15";
    d.peptideReminderLastFired = "2026-12-02";
    const back = parseBackup(JSON.stringify(buildBackup(d))).data;
    expect(back.peptideReminderCompounds).toEqual(["BPC-157", "TB-500"]);
    expect(back.settings.peptideReminderTime).toBe("21:15");
    expect(back.peptideReminderLastFired).toBe("2026-12-02");
    const bad = normalizeData({ settings: { peptideReminderTime: "soon" }, peptideReminderCompounds: [1, "X"], peptideReminderLastFired: "nope" });
    expect(bad.settings.peptideReminderTime).toBe("08:00");
    expect(bad.peptideReminderCompounds).toEqual(["X"]);
    expect(bad.peptideReminderLastFired).toBeUndefined();
  });
});
