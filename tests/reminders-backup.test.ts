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
      "7:30 AM", "9:00 AM", "10:30 AM", "12:00 PM", "1:30 PM", "3:00 PM", "4:30 PM", "6:00 PM", "7:00 PM", "8:00 PM",
    ]);
  });
  it("nothing fires while notifications are off", () => {
    const d = createDefaultData();
    expect(dueReminders(d, "2026-12-03", 0, 24 * 60)).toEqual([]);
  });
  it("hydration reminders stop once the water goal is reached", () => {
    const d = createDefaultData();
    d.settings.notificationsEnabled = true;
    const due = (x = d) => dueReminders(x, "2026-12-03", minutesOf("08:59"), minutesOf("09:00"));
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
    expect(() => parseBackup("{}")).toThrow();
    expect(() => parseBackup("nope")).toThrow();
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
