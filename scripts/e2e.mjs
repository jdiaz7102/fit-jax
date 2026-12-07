// End-to-end check of the static build (served from ./out) in headless Chrome at iPhone width.
// Usage: npx serve out -l 3101 & node scripts/e2e.mjs
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

// BASE_URL = origin; BASE_PATH = sub-path the build was made for (e.g. /fit-jax), default root.
const ORIGIN = (process.env.BASE_URL || "http://127.0.0.1:3101").replace(/\/+$/, "");
const PREFIX = (process.env.BASE_PATH || "").replace(/\/+$/, "");
const BASE = ORIGIN + PREFIX;
const OUT = process.env.SHOTS_DIR || "screenshots-fitjax";
mkdirSync(OUT, { recursive: true });
const results = [];
const ok = (name, cond, extra = "") => {
  results.push({ name, pass: !!cond, extra });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
};
const pad = (n) => String(n).padStart(2, "0");
const now = new Date();
const today = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.grantPermissions(["notifications"], { origin: ORIGIN });
// Record notifications shown via the service worker (headless Chrome has no visible notifications).
await ctx.addInitScript(() => {
  const orig = ServiceWorkerRegistration.prototype.showNotification;
  ServiceWorkerRegistration.prototype.showNotification = function (title, opts) {
    const log = JSON.parse(localStorage.getItem("__e2e_notes") || "[]");
    log.push({ title, body: opts && opts.body, icon: opts && opts.icon, url: opts && opts.data && opts.data.url });
    localStorage.setItem("__e2e_notes", JSON.stringify(log));
    return orig.call(this, title, opts);
  };
});
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const TEST_PIN = "2468";
const NEW_PIN = "1357";
let currentPin = TEST_PIN;
const createPhotoPin = async (pin = TEST_PIN) => {
  await page.getByTestId("photo-pin-dialog").waitFor();
  ok("photo area prompts Create a 4-digit PIN when none is set", /Create a 4-digit PIN/.test(await page.getByTestId("photo-pin-dialog").innerText()));
  await page.getByTestId("photo-pin-input").fill(pin);
  await page.getByTestId("photo-pin-confirm").fill(pin);
  await page.getByTestId("photo-pin-submit").click();
  await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
};
const enterPhotoPin = async (pin = TEST_PIN) => {
  await page.getByTestId("photo-pin-dialog").waitFor();
  await page.getByTestId("photo-pin-input").fill(pin);
  await page.getByTestId("photo-pin-submit").click();
  await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
};

const dismissPin = async () => {
  const dlg = page.getByTestId("photo-pin-dialog");
  if (!(await dlg.count())) return;
  const text = await dlg.innerText();
  if (/Create a 4-digit PIN/.test(text)) await createPhotoPin();
  else await enterPhotoPin(currentPin);
};
if (typeof page.addLocatorHandler === "function") {
  await page.addLocatorHandler(page.getByTestId("photo-pin-dialog"), dismissPin);
}

// Home groups Pray..Day trading in one collapsed dropdown; open it before touching those rows.
const openMorning = async () => {
  await dismissPin();
  if ((await page.getByTestId("life-group-panel-morning").count()) === 0) await page.getByTestId("life-group-toggle-morning").click();
  if ((await page.getByTestId("life-group-panel-afternoon").count()) === 0) await page.getByTestId("life-group-toggle-afternoon").click();
};
const shot = async (name, full = false) => {
  const p = `${OUT}/${name}.png`;
  await page.waitForTimeout(250);
  await page.screenshot({ path: p, fullPage: full });
  return p;
};

// 1. Home = calendar + today's Daily Life checklist (first-time user, empty storage)
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("calendar-grid").waitFor();
await page.getByTestId("daily-life").waitFor();
const raw = await page.evaluate(() => ({
  logo: document.querySelector('img[alt="JaxFit"]')?.getAttribute("src"),
  nav: [...document.querySelectorAll("nav a")].map((a) => [a.textContent.trim(), a.getAttribute("href")]),
}));
ok("nav is Home / Workouts / Streak / Water / Word / Night / Pray before I eat / Posture / More with base-path links", JSON.stringify(raw.nav.map((n) => n[0].replace(/\s+/g, " "))) === JSON.stringify(["Home", "Workouts", "Streak", "Water", "Word", "Night", "Pray before I eat", "Posture", "More"]) && raw.nav.every((n) => n[1].startsWith(PREFIX + "/")) && raw.logo === PREFIX + "/icons/logo.svg", JSON.stringify(raw));
ok("today is highlighted and selected", (await page.getByTestId("day-today").getAttribute("aria-current")) === "date" && (await page.getByTestId("day-today").getAttribute("aria-pressed")) === "true");
await openMorning();
const labels = (await page.locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());
// Weekday-aware: Day trading is Mon-Thu only; Breakup Lounge work is every day; 90 Day Reset items start 2026-12-07.
const wd = now.getDay();
const RESET_START = "2026-12-07";
const MORNING = ["Pray", "Supplements", "Read Bible", "Inversion table", "Cold plunge", "Morning sunlight", "Peptides", "Breakfast", "Watch a sermon", "Mirroring", "Day trading prayer", "Day trading"];
const AFTERNOON = ["Creatine", "Aminos", "Gym", "Running", "Stretching 30 minutes", "Lunch", "Audiobook", "Money workbook", "App Dev"];
const orig10 = [...MORNING, ...AFTERNOON, "Self image"];
const resetDaily = ["Cook or meal prep"];
const resetWeekday = (w) => ({ 1: ["Monday check-in"], 2: [], 3: [], 4: ["Pay self"], 5: [], 6: ["Grounding outdoors: nature"], 0: ["Church", "Weekly reflection (journal entry)"] })[w];
const expectedFor = (w, date) => [...orig10.filter((l) => {
  if (l === "Day trading" || l === "Day trading prayer") return w >= 1 && w <= 4;
  if (l === "Cold plunge") return [1, 2, 3, 6].includes(w);
  return true;
}), ...(date >= RESET_START ? (w === 1 ? ["Monday check-in", ...resetDaily] : [...resetDaily, ...resetWeekday(w)]) : [])];
const EXPECT = expectedFor(wd, today);
ok("Daily Life checklist in order, Pray first (exactly 'Pray'), weekday-aware", JSON.stringify(labels) === JSON.stringify(EXPECT), labels.join(" | "));
const homeText = await page.getByTestId("daily-life").innerText();
ok("Neck work and the book item live on the schedule, not Daily Life (no basketball / Posture cue)", !homeText.includes("Neck correction") && !homeText.includes("Neck work") && !homeText.includes("Foot scrub") && !homeText.includes("Read one chapter of a physical book") && !/basketball/i.test(homeText) && !homeText.includes("Posture cue"), homeText.replace(/\s+/g, " ").slice(0, 240));
ok("Self image is on the checklist with a private lock", labels.includes("Self image") && (await page.getByTestId("private-lock").count()) >= 1);
ok("home shows Measurements and Daily Goals cards", (await page.getByTestId("measures-card").isVisible()) && (await page.getByTestId("daily-goals").isVisible()));
ok("monthly measurements nudge shows before any monthly entry", await page.getByTestId("measures-nudge").isVisible());

ok("first-time user sees Today + the first items without scrolling", await page.getByTestId("dl-date").isVisible() && (await page.getByTestId("life-l-pray").boundingBox()).y < 844 - 70, JSON.stringify(await page.getByTestId("life-l-pray").boundingBox()));
const tap = await page.getByTestId("life-l-pray").boundingBox();
ok("tap targets are at least 48px tall", tap.height >= 48 && (await page.getByTestId("start-today-workout").boundingBox()).height >= 48 && (await page.getByTestId("nav-more").boundingBox()).height >= 48, `row=${tap.height}`);
ok("no stats panels / priority lifts on home", (await page.getByText("Priority lifts").count()) === 0 && (await page.getByText("Avg logged day").count()) === 0);
ok("Gym has Gym and Running checkboxes, plus a Running item with a note field", (await page.getByTestId("gym-done-check").isVisible()) && (await page.getByTestId("gym-run-check").isVisible()) && (await page.getByTestId("life-l-running").isVisible()) && (await page.getByTestId("running-note").getAttribute("placeholder")) === "What did you run today?");
await shot("01-home");

// 2. One tap checks items right on home; persists; calendar colour updates
const before = await page.getByTestId("dl-count").innerText();
await page.getByTestId("life-l-pray").click();
await page.getByTestId("gym-done-check").click();
await page.getByTestId("life-l-stretch").click();
await page.waitForTimeout(300);
const after = await page.getByTestId("dl-count").innerText();
ok("one tap checks an item on the home screen", after.startsWith("3 of") && before.startsWith("0 of"), `${before} → ${after}`);
ok("today's calendar cell turns partial", (await page.getByTestId("day-today").getAttribute("data-status")) === "partial");
await page.evaluate(() => window.scrollTo(0, 0));
await shot("02-home-partial");
await page.getByTestId("daily-life").scrollIntoViewIfNeeded();
await shot("02b-home-partial-checklist");
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("daily-life").waitFor();
await openMorning();
ok("checks persist after reload", (await page.getByTestId("life-l-pray").getAttribute("data-checked")) === "true" && (await page.getByTestId("dl-count").innerText()).startsWith("3 of"));

// 3. Tap another day → checklist switches in place (no navigation)
const urlBefore = page.url();
const cells = await page.locator('[data-testid^="day-20"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
const other = cells[0];
await page.getByTestId(other).click();
await page.waitForTimeout(300);
const otherDate = await page.getByTestId("dl-date").innerText();
ok("tapping another day switches the checklist in place", page.url() === urlBefore && (await page.getByTestId("dl-count").innerText()).startsWith("0 of") && (await page.getByTestId("back-to-today").isVisible()), `${other} → ${otherDate}`);
await page.getByTestId("back-to-today").click();
ok("back to today", (await page.getByTestId("dl-count").innerText()).startsWith("3 of"));
await page.getByTestId("nav-streak").click();
await page.waitForURL(/\/streak\//);
await page.getByTestId("winning-streak-input").fill("Crushed my workout");
await page.waitForTimeout(200);
ok("Winning Streak (own tab) saves a line, counts as done, and shows a 1-day streak", (await page.getByTestId("life-l-winning").getAttribute("data-checked")) === "true" && (await page.getByTestId("winning-streak-input").inputValue()) === "Crushed my workout" && (await page.getByTestId("winning-streak-count").innerText()) === "1-day streak");
await page.getByTestId("nav-home").click();
await page.getByTestId("daily-life").waitFor();
ok("Winning Streak is no longer on the Home card", (await page.getByTestId("winning-streak-input").count()) === 0);
await openMorning();

// 4. Running markers (monthly laser facial is retired)
ok("calendar marks scheduled run days", (await page.locator('[data-testid^="run-mark-"]').count()) >= 12);
ok("monthly laser facial is gone from the calendar and Daily Life", (await page.locator('[data-testid^="laser-mark-"]').count()) === 0 && (await page.getByTestId("life-laser").count()) === 0);
await page.getByTestId("gym-run-check").click();
await page.waitForTimeout(200);
ok("checking Running under Gym marks Gym done and can be combined with Gym", (await page.getByTestId("gym-run-check").getAttribute("data-checked")) === "true" && (await page.getByTestId("life-l-gym").getAttribute("data-checked")) === "true");

// 5. Notes: one tap from home, autosave, shows on home + day view
await page.getByTestId("open-notes").click();
await page.getByTestId("workout-note").fill("Felt strong. Energy 8/10.");
await page.getByText("Saved ✓").waitFor({ timeout: 4000 }).catch(() => {});
ok("home note autosaves with a Saved indicator", (await page.getByTestId("workout-note-status").innerText()).includes("Saved"));

// 6. Start today's workout: one tap from home (Day 1 by rotation)
const wlabel = await page.getByTestId("start-today-workout").innerText();
ok("home shows 'Start today's workout · Day 1 · focus'", /Start today's workout\s+Day 1 · /.test(wlabel), wlabel.replace(/\n/g, " / "));
await page.getByTestId("start-today-workout").click();
await page.getByTestId("active-workout").waitFor();
ok("one tap opens today's workout session", page.url().includes("tab=workouts"));
const noteBox = await page.getByTestId("workout-note").inputValue();
ok("workout session shows the same note at the end", noteBox === "Felt strong. Energy 8/10.", noteBox);
await page.getByTestId("workout-note").fill("Felt strong. Energy 8/10. Hip thrusts PR.");
await page.waitForTimeout(900);
await page.getByTestId("workout-note").scrollIntoViewIfNeeded();
await shot("04-workout-notes");
await page.getByTestId("complete-workout").click();
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("daily-life").waitFor();
await openMorning();
ok("note shows on today's home card", (await page.getByTestId("home-workout-note").innerText()).includes("Hip thrusts PR"));
ok("after Day 1 the workout row shows done", /Workout done/.test(await page.getByTestId("start-today-workout").innerText()));
await page.goto(BASE + `/day/?d=${today}&tab=morning`, { waitUntil: "networkidle" });
await page.getByTestId("panel-morning").waitFor();
ok("deep link to a day tab still works and shows the workout note", (await page.getByTestId("day-workout-note").innerText()).includes("Hip thrusts PR"));

// 7. More menu: everything else
await page.getByTestId("nav-more").click();
await page.getByTestId("more-today").waitFor();
const moreItems = await page.locator('[data-testid^="more-"] a, a[data-testid^="more-"]').allInnerTexts();
ok("More lists the parked sections", ["Morning routine", "Hydration", "Nutrition", "Supplements", "Peptide log", "Daily goals", "Body progress", "Personal notes", "Settings", "Backup and export"].every((x) => moreItems.some((m) => m.startsWith(x))), moreItems.map((m) => m.split("\n")[0]).join(" | "));
await shot("03-more");
for (const [id, panel] of [["peptides", "panel-peptides"], ["body", "panel-body"], ["hydration", "panel-hydration"]]) {
  await page.goto(BASE + "/more/", { waitUntil: "networkidle" });
  await page.getByTestId(`more-${id}`).click();
  await page.getByTestId(panel).waitFor();
}
ok("More → Peptide log / Body progress / Hydration open", true);
await page.goto(BASE + `/day/?d=${today}&tab=hydration`, { waitUntil: "networkidle" });
await page.getByTestId("add-serving-oz").waitFor();
const add10 = page.getByTestId("add-serving-oz");
ok("Hydration primary quick-add is +10 oz", /\+10\s*oz/.test(await add10.innerText()), await add10.innerText());
const addBox = await add10.boundingBox();
ok("+10 oz primary is at least 56px tall", addBox && addBox.height >= 56, `h=${addBox && addBox.height}`);
await add10.click();
await page.waitForTimeout(200);
ok("one tap +10 oz logs 10 ounces", (await page.getByTestId("water-total").innerText()).includes("10"), await page.getByTestId("water-total").innerText());
ok("Undo toast appears after adding water", await page.getByTestId("undo-toast").isVisible());
await page.getByTestId("undo-toast-action").click();
await page.waitForTimeout(200);
ok("Undo removes the 10 oz", (await page.getByTestId("water-total").innerText()).startsWith("0"), await page.getByTestId("water-total").innerText());
await add10.click();
await page.waitForTimeout(200);
ok("re-adding +10 oz after undo works", (await page.getByTestId("water-total").innerText()).includes("10"));
await page.goto(BASE + `/day/?d=${today}&tab=peptides`, { waitUntil: "networkidle" });
ok("peptide log has Morning and Night groups", (await page.getByTestId("pep-group-morning").isVisible()) && (await page.getByTestId("pep-group-night").count()) === 1);
await page.goto(BASE + `/day/?d=${today}&tab=body`, { waitUntil: "networkidle" });
ok("body progress: weighing / measurements / weight history", (await page.getByText("Morning Weighing").count()) === 1 && (await page.getByText("Measurements").count()) >= 1 && (await page.getByText("Weight History").count()) === 1);

// 8. Workouts: Day 6 Strongman in rotation; Day 1 done → Day 2 next
await page.getByTestId("nav-workouts").click();
await page.getByTestId("next-workout").waitFor();
const order = await page.getByText(/Rotation order:/).innerText();
ok("rotation includes Day 6 (6-day rotation)", order.includes("Day 5 → Day 6") && (await page.getByText("6-day rotation", { exact: false }).count()) === 1, order);
ok("Day 6 focus is Strongman", (await page.getByText("Strongman").count()) >= 1);
ok("rotation advances to Day 2 after completing Day 1", (await page.getByTestId("next-workout").innerText()).startsWith("Day 2"));

// 9. Settings: Daily Life section; export includes new fields
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
await page.getByTestId("run-day-1").waitFor();
ok("settings: run days default Mon/Wed/Fri, monthly laser settings gone", (await page.getByTestId("run-day-1").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("run-day-3").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("run-day-5").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("laser-day").count()) === 0 && (await page.getByText("Laser facial (monthly)").count()) === 0);
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-json").click()]);
const backup = JSON.parse(await (await import("node:fs/promises")).readFile(await dl.path(), "utf8"));
const bd = backup.data.days[today] || {};
ok("JSON export includes Daily Life, run, workout note, Day 6", bd.life?.["l-pray"] === true && bd.run === true && bd.workoutNote?.includes("PR") && backup.data.workouts.some((w) => w.id === "w6") && backup.data.lifeItems.length >= 20 && !backup.data.lifeItems.some((i) => i.id === "l-selfimage"), JSON.stringify({ life: bd.life, run: bd.run }));

// Water section: collapsed by default, expands to 10 timed slots; header total is out of 100 oz
await page.goto(BASE + "/", { waitUntil: "networkidle" });
// Earlier hydration checks may have left 10 oz on today; start this section from 0.
await page.evaluate((d) => {
  const raw = localStorage.getItem("fitjax:data:v1");
  if (!raw) return;
  const data = JSON.parse(raw);
  if (data.days?.[d]) {
    data.days[d].servings = [];
    data.days[d].waterExtras = [];
    localStorage.setItem("fitjax:data:v1", JSON.stringify(data));
  }
}, today);
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("nav-water").click();
await page.getByTestId("water-section").waitFor();
const waterToggle = page.getByTestId("water-toggle");
ok("Water has its own tab and is gone from Home", (await page.getByTestId("water-section").isVisible()) && /\/water\//.test(page.url()));
ok("Water tab opens with the checklist showing", (await waterToggle.getAttribute("aria-expanded")) === "true" && (await page.getByTestId("water-checklist").count()) === 1);
ok("Water header shows 0/100 oz", /^0\s*\/\s*100 oz$/.test((await page.getByTestId("water-section-total").innerText()).trim()), await page.getByTestId("water-section-total").innerText());
ok("Water has 10 timed items", (await page.locator("[data-testid^=water-slot-]").count()) === 10);
ok("first slot is 7 AM", /7 AM/.test(await page.getByTestId("water-slot-1").innerText()));
await page.getByTestId("water-slot-1").click();
ok("checking 7 AM adds 10 oz to the header total", /^10\s*\/\s*100 oz$/.test((await page.getByTestId("water-section-total").innerText()).trim()), await page.getByTestId("water-section-total").innerText());
await waterToggle.click();
ok("Water collapses again and hides the checklist", (await waterToggle.getAttribute("aria-expanded")) === "false" && (await page.getByTestId("water-checklist").count()) === 0);
await page.getByTestId("nav-home").click();
await page.getByTestId("daily-goals").waitFor();

// Daily Goals: empty → add a custom check goal; other day starts at 0
await page.getByTestId("daily-goals").scrollIntoViewIfNeeded();
ok("Daily Goals empty state is shown", /No goals yet/.test(await page.getByTestId("goals-count").innerText()));
ok("Water and Steps chips are gone", (await page.getByTestId("chip-water").count()) === 0 && (await page.getByTestId("chip-steps").count()) === 0);
await shot("05-goals-empty");
await page.getByTestId("custom-goal").fill("Read");
await page.getByTestId("add-custom-goal").click();
ok("custom goal starts unchecked", /0 of 1/.test(await page.getByTestId("goals-count").innerText()), await page.getByTestId("goals-count").innerText());
await shot("06-goals-partial");
const goalRow = page.locator("li[data-testid^=goal-]").first();
await goalRow.scrollIntoViewIfNeeded();
await goalRow.click();
ok("custom goal completes when checked", /1 of 1/.test(await page.getByTestId("goals-count").innerText()), await page.getByTestId("goals-count").innerText());
await shot("07-goals-complete");
const otherDay = (await page.locator("[data-testid^=day-2026-12-]").filter({ hasNot: page.locator("[aria-current=date]") }).first().getAttribute("data-testid"));
await page.getByTestId(otherDay).click();
await page.waitForTimeout(200);
ok("goals reset on another date", /0 of 1/.test(await page.getByTestId("goals-count").innerText()), await page.getByTestId("goals-count").innerText());
await page.getByTestId("back-to-today").click();
ok("today's goal count is kept", /1 of 1/.test(await page.getByTestId("goals-count").innerText()));

// Peptide Log all taken + calendar dot
await page.getByTestId("nav-more").click();
await page.getByTestId("more-peptides").click();
await page.getByTestId("pep-group-morning").waitFor();
ok("peptide log has Log all taken", await page.getByTestId("pep-log-all-morning").isVisible());
await shot("08-pep-before");
await page.getByTestId("pep-log-all-morning").click();
ok("Log all taken marks the morning group", /7\/7 logged/.test(await page.getByTestId("pep-group-progress-morning").innerText()) || (await page.getByTestId("pep-all-taken-morning").isVisible()), await page.getByTestId("pep-group-progress-morning").innerText());
await shot("09-pep-after");
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("calendar-grid").waitFor();
ok("calendar shows a peptides-logged indicator after Log all taken", (await page.getByTestId(`pep-mark-${today}`).count()) === 1);
await shot("10-calendar-pep");

// Supplements stack
await page.goto(BASE + `/day/?d=${today}&tab=supplements`, { waitUntil: "networkidle" });
await page.getByTestId("supp-group-morning").waitFor();
const mornNames = await page.getByTestId("supp-group-morning").innerText();
const nightNames = await page.getByTestId("supp-group-night").innerText();
ok("supplement morning/night lists are exact", /Creatine/.test(mornNames) && /Aminos/.test(mornNames) && /Vitamin D3 \+ K2/.test(mornNames) && /Armor Thyroid/.test(mornNames) && /Adderall/.test(mornNames) && /Vitamin B complex/.test(mornNames) && /Zinc/.test(nightNames) && /Magnesium/.test(nightNames) && /Ashwagandha/.test(nightNames) && (await page.getByTestId("supp-progress-night").innerText()).startsWith("0/3"), mornNames.replace(/\s+/g, " ") + " || " + nightNames.replace(/\s+/g, " "));
await page.getByTestId("supp-log-all-morning").click();
ok("supplement Log all taken works", (await page.getByTestId("supp-progress-morning").innerText()).startsWith("6/6") || (await page.getByTestId("supp-all-taken-morning").count()) === 1);
await shot("11-supplements");
await page.goto(BASE + "/", { waitUntil: "networkidle" });
ok("calendar shows a supplements indicator", (await page.getByTestId(`supp-mark-${today}`).count()) === 1);

// Morning routine order via More
await page.goto(BASE + `/day/?d=${today}&tab=morning`, { waitUntil: "networkidle" });
const morningText = await page.getByTestId("panel-morning").innerText();
ok("Morning Routine is Self-image, Breakfast, Weights, Peptides (no Protein cake, no Coffee)",
  /Self-image[\s\S]*Breakfast[\s\S]*Weights[\s\S]*Peptides/.test(morningText) && !/Protein cake/i.test(morningText) && !/Coffee/.test(morningText),
  morningText.replace(/\s+/g, " ").slice(0, 240));

// Measurements: weekly log does not clear monthly nudge; monthly log does; change + trend; goal photo
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("measures-card").scrollIntoViewIfNeeded();
const nudged = (await page.getByTestId("measures-nudge").count()) === 1;
await page.getByTestId("quick-weekly").click();
await page.getByTestId("weekly-bf").fill("24.2");
await page.getByTestId("weekly-bmi").fill("24.0");
await page.getByTestId("weekly-save").click();
await page.getByTestId("measures-card").waitFor();
ok("quick weekly log shows on the home card and does not satisfy the monthly nudge",
  /24\.2%/.test(await page.getByTestId("measures-latest").innerText()) && (await page.getByTestId("measures-nudge").count()) === (nudged ? 1 : 1),
  await page.getByTestId("measures-latest").innerText());
await page.getByTestId("open-measures").click();
await dismissPin();
await page.getByTestId("log-monthly").click();
await page.getByTestId("monthly-date").fill("2026-11-02");
await page.getByTestId("meas-weightLb").fill("155");
await page.getByTestId("meas-waistIn").fill("30");
await page.getByTestId("meas-bodyFat").fill("26");
await page.getByTestId("save-monthly").click();
await page.getByTestId("log-monthly").click();
await page.getByTestId("monthly-date").fill(today);
await page.getByTestId("meas-weightLb").fill("148");
await page.getByTestId("meas-waistIn").fill("29.5");
await page.getByTestId("meas-bodyFat").fill("24.8");
await page.getByTestId("save-monthly").click();
await page.getByTestId("trend-weightLb").waitFor();
ok("monthly logs show a change and a trend", /since last log/.test(await page.getByTestId("trend-waistIn").innerText()) && (await page.getByTestId("measure-trend").count()) >= 1);
await shot("12-measures-entries");
// goal photo
const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: { r: 0, g: 229, b: 255 } } }).png().toBuffer();
const photoAccept = (await page.getByTestId("goal-photo-input").getAttribute("accept") || "");
ok("goal photo picker accepts PNG", /image\/png/i.test(photoAccept) && /\.png/i.test(photoAccept), photoAccept);
await page.getByTestId("goal-photo-input").setInputFiles({ name: "IMG_1919.PNG", mimeType: "image/png", buffer: png });
await page.getByTestId("goal-photo").waitFor({ timeout: 8000 });
ok("goal photo appears after picking a file", await page.getByTestId("goal-photo").isVisible());
ok("unlocked goal photo has a real image source", ((await page.getByTestId("goal-photo").getAttribute("src")) || "").startsWith("blob:"));
await shot("13-measures-photo");
if (typeof page.removeLocatorHandler === "function") await page.removeLocatorHandler(page.getByTestId("photo-pin-dialog"));
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("photo-pin-dialog").waitFor();
ok("photos stay hidden after reload until the PIN is entered", (await page.getByTestId("goal-photo").count()) === 0 && (await page.locator('img[alt="Goal photo"]').count()) === 0 && (await page.getByTestId("goal-photo-locked").count()) === 1);
await page.getByTestId("photo-pin-input").fill("0000");
await page.getByTestId("photo-pin-submit").click();
await page.waitForTimeout(200);
ok("wrong PIN shows an error and keeps photos hidden", (await page.getByTestId("photo-pin-error").count()) === 1 && (await page.getByTestId("goal-photo").count()) === 0);
await enterPhotoPin();
await page.getByTestId("goal-photo").waitFor({ timeout: 8000 });
ok("goal photo is visible again after unlocking", await page.getByTestId("goal-photo").isVisible());
page.once("dialog", (d) => d.accept());
await page.getByTestId("remove-goal-photo").click();
await page.waitForTimeout(300);
ok("goal photo can be removed", (await page.getByTestId("goal-photo").count()) === 0);

// Change PIN in Settings, then unlock with the new one
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
await page.getByTestId("photo-pin-settings").waitFor();
ok("Settings shows Change PIN when a PIN is set", (await page.getByTestId("photo-pin-change").count()) === 1 && (await page.getByTestId("photo-pin-create").count()) === 0);
await page.getByTestId("photo-pin-change").click();
await page.getByTestId("photo-pin-dialog").waitFor();
await page.getByTestId("photo-pin-current").fill(TEST_PIN);
await page.getByTestId("photo-pin-input").fill(NEW_PIN);
await page.getByTestId("photo-pin-confirm").fill(NEW_PIN);
await page.getByTestId("photo-pin-submit").click();
await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
ok("Change PIN closes after saving a new PIN", (await page.getByTestId("photo-pin-dialog").count()) === 0);
await page.goto(BASE + "/progress/", { waitUntil: "networkidle" });
await page.getByTestId("photo-pin-dialog").waitFor();
ok("progress photos stay locked after a reload until the new PIN is entered", /Enter PIN/.test(await page.getByTestId("photo-pin-dialog").innerText()) && (await page.locator("img[alt*='progress photo']").count()) === 0);
await page.getByTestId("photo-pin-input").fill(TEST_PIN);
await page.getByTestId("photo-pin-submit").click();
await page.waitForTimeout(200);
ok("old PIN is rejected after a change", (await page.getByTestId("photo-pin-error").count()) === 1);
await enterPhotoPin(NEW_PIN);
ok("new PIN unlocks progress photos", (await page.getByTestId("photo-pin-dialog").count()) === 0);
currentPin = NEW_PIN;
if (typeof page.addLocatorHandler === "function") {
  await page.addLocatorHandler(page.getByTestId("photo-pin-dialog"), dismissPin);
}


await page.goto(BASE + "/", { waitUntil: "networkidle" });
ok("monthly nudge is gone after a monthly entry this month", (await page.getByTestId("measures-nudge").count()) === 0);
await shot("14-home-measures");

// 8. Service worker + manifest + offline
const sw = await page.evaluate(async () => {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((r) => setTimeout(() => r(null), 8000))]);
  return reg ? { scope: reg.scope, active: !!reg.active, state: reg.active?.state } : null;
});
ok("service worker registers and activates", sw && sw.active && sw.scope === BASE + "/", JSON.stringify(sw));
await page.reload({ waitUntil: "networkidle" });
ok("page is controlled by the service worker", await page.evaluate(() => !!navigator.serviceWorker.controller));
const head = await page.evaluate(() => ({
  manifest: document.querySelector('link[rel="manifest"]')?.getAttribute("href"),
  apple: document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href"),
  capable: document.querySelector('meta[name="mobile-web-app-capable"]')?.getAttribute("content"),
  appleCapable: document.querySelector('meta[name="apple-mobile-web-app-capable"]')?.getAttribute("content"),
  status: document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')?.getAttribute("content"),
  viewport: document.querySelector('meta[name="viewport"]')?.getAttribute("content"),
}));
ok("iOS/PWA head tags present", head.manifest === PREFIX + "/manifest.webmanifest" && head.apple === PREFIX + "/apple-touch-icon.png" && head.apple && head.capable === "yes" && head.viewport.includes("viewport-fit=cover"), JSON.stringify(head));
const mres = await page.request.get(BASE + "/manifest.webmanifest");
const man = await mres.json();
const manOk = man.name === "JaxFit" && man.start_url === PREFIX + "/" && man.scope === PREFIX + "/" && man.display === "standalone" && man.icons.some((i) => i.sizes === "192x192") && man.icons.some((i) => i.sizes === "512x512") && man.icons.some((i) => i.purpose === "maskable");
let iconsOk = true;
const iconNotes = [];
for (const i of man.icons) {
  const r = await page.request.get(ORIGIN + i.src);
  iconsOk &&= i.src.startsWith(PREFIX + "/");
  const meta = await sharp(await r.body()).metadata();
  const good = r.status() === 200 && `${meta.width}x${meta.height}` === i.sizes;
  iconsOk &&= good;
  iconNotes.push(`${i.src}:${r.status()}:${meta.width}x${meta.height}`);
}
ok(`manifest valid (name, start_url ${PREFIX}/, scope ${PREFIX}/, standalone, 192/512/maskable)`, manOk && mres.headers()["content-type"].includes("manifest+json"), mres.headers()["content-type"]);
ok("manifest icons resolve at declared sizes", iconsOk, iconNotes.join(" "));
await ctx.setOffline(true);
await page.goto(BASE + "/").catch(() => {});
await page.getByTestId("daily-life").waitFor({ timeout: 8000 }).catch(() => {});
const offCount = await page.getByTestId("dl-count").innerText().catch(() => "");
ok("works offline (service worker, data intact)", offCount.startsWith(`${3 + 1} of`), offCount); // 3 Home checks (Pray, Gym, Stretching) + Winning Streak; run is no longer a separate Daily Life row
await ctx.setOffline(false);

// 8b. Denied notification permission is handled clearly
const denied = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
await denied.addInitScript(() => {
  Object.defineProperty(Notification, "permission", { get: () => "default" });
  Notification.requestPermission = async () => "denied";
});
const dn = await denied.newPage();
await dn.goto(BASE + `/day/?d=${today}&tab=peptides`, { waitUntil: "networkidle" });
await dn.getByTestId("pep-reminder-GHK-Cu").waitFor();
await dn.getByTestId("pep-reminder-GHK-Cu").click();
await dn.getByTestId("pep-reminder-msg").waitFor({ timeout: 5000 }).catch(() => {});
const deniedMsg = await dn.getByTestId("pep-reminder-msg").innerText().catch(() => "");
const deniedOn = await dn.getByTestId("pep-reminder-GHK-Cu").locator("input").isChecked();
ok("denied permission shows a clear message and keeps the toggle off", /blocked/i.test(deniedMsg) && !deniedOn, deniedMsg.slice(0, 80));
await denied.close();


// 9. 90 Day Reset: Day X of 90, reset items, weekday items, weekly schedule, check-in markers
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("reset-card").waitFor();
const pre = today < RESET_START;
if (pre) {
  ok("before Day 1 the pill and card say when it starts and no reset items show", /starts in/i.test(await page.getByTestId("reset-day").innerText()) && (await page.getByTestId("reset-section").count()) === 0 && (await page.getByTestId("reset-start-today").isVisible()));
  await page.getByTestId("reset-start-today").click();
  await page.waitForTimeout(300);
}
ok("Day 1 of 90 shows on today's checklist after starting", /Day 1 of 90/.test(await page.getByTestId("reset-day").innerText()) && /Day 1 of 90/.test(await page.getByTestId("reset-card").getByTestId("reset-title").innerText()), await page.getByTestId("reset-day").innerText());
ok("90 Day Reset title sits above the done counter in the Daily Life card", /^90 day reset$/i.test((await page.getByTestId("daily-life").getByTestId("reset-title").innerText()).trim()) && /\d+ of \d+ done/.test(await page.getByTestId("dl-count").innerText()));
await openMorning();
const labels2 = (await page.locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());
ok("checklist now has the reset items for today's weekday, originals untouched", JSON.stringify(labels2) === JSON.stringify(expectedFor(wd, "9999-12-31")), labels2.join(" | "));
ok("calendar marks Day 1 with a D1 marker", (await page.getByTestId(`reset-mark-${today}`).innerText()) === "D1");
await page.getByTestId("nav-pray").click();
await page.getByTestId("pray-page").waitFor();
await page.getByTestId("life-l-pray-meal").click();
await page.waitForTimeout(250);
ok("Pray before I eat checks with one tap on its tab", (await page.getByTestId("life-l-pray-meal").getAttribute("data-checked")) === "true");
await page.getByTestId("nav-home").click();
await page.getByTestId("daily-life").waitFor();
// weekday-only behaviour via the calendar: pick a Saturday and a Sunday in the current month
const dayCells = await page.locator('[data-testid^="day-20"], [data-testid="day-today"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
const dateOf = (id) => (id === "day-today" ? today : id.slice(4));
const wdOf = (k) => new Date(+k.slice(0, 4), +k.slice(5, 7) - 1, +k.slice(8, 10)).getDay();
const futureOnly = (w) => dayCells.map(dateOf).find((k) => wdOf(k) === w && k >= today);
const sat = futureOnly(6), sun = futureOnly(0);
if (sat) {
  await page.getByTestId(sat === today ? "day-today" : `day-${sat}`).click();
  await openMorning();
  const t = await page.getByTestId("daily-life").innerText();
  ok("Saturday: grounding and App Dev show; trading and church do not", t.includes("Grounding outdoors: nature") && t.includes("App Dev") && (await page.getByTestId("life-l-trading").count()) === 0 && !t.includes("Church") && !t.includes("dictionary"));
}
if (sun) {
  await page.getByTestId(sun === today ? "day-today" : `day-${sun}`).click();
  await page.getByTestId("reflection").waitFor();
  const t = await page.getByTestId("daily-life").innerText();
  ok("Sunday: church + weekly reflection with the 5 prompts", t.includes("Church") && ["What am I grateful for this week?", "What did I do well?", "What did I miss?", "What needs improvement next week?", "What actions will I take to show up better next week?"].every((q) => t.includes(q)));
  await page.getByTestId("reflection-text").fill("Grateful for Robert and the app.");
  await page.waitForTimeout(300);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByTestId(sun === today ? "day-today" : `day-${sun}`).click();
  ok("reflection text is saved in that day's notes", (await page.getByTestId("reflection-text").inputValue()) === "Grateful for Robert and the app.");
  const notesPage = await ctx.newPage();
  await notesPage.goto(BASE + `/day/?d=${sun}&tab=notes`, { waitUntil: "networkidle" });
  ok("the same text shows in Personal notes", (await notesPage.getByTestId("notes").inputValue()) === "Grateful for Robert and the app.");
  await notesPage.close();
}
// Monday check-in: card + row only on Mondays; links open the two-section check-in
await page.goto(BASE + "/", { waitUntil: "networkidle" });
const nextMon = await page.evaluate((t) => { const d = new Date(+t.slice(0, 4), +t.slice(5, 7) - 1, +t.slice(8, 10)); while (d.getDay() !== 1 || `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}` < t) d.setDate(d.getDate() + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, today < RESET_START ? RESET_START : today);
if (nextMon.slice(0, 7) !== today.slice(0, 7)) await page.getByTestId("next-month").click();
await page.getByTestId(nextMon === today ? "day-today" : `day-${nextMon}`).click();
ok("Monday shows the Monday check-in card and row", /Monday check-in/.test(await page.getByTestId("reset-checkin").innerText()) && /Monday check-in/.test(await page.getByTestId("life-l-checkin").innerText()));
ok("check-in links open Progress photos and Scale sections", (await page.getByTestId("checkin-photos-link").getAttribute("href")).includes("/checkin/") && (await page.getByTestId("checkin-scale-link").getAttribute("href")).includes("s=scale"));
const tue = await page.evaluate((m) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1, +m.slice(8, 10) + 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, nextMon);
if (tue.slice(0, 7) === nextMon.slice(0, 7)) {
  await page.getByTestId(tue === today ? "day-today" : `day-${tue}`).click();
  ok("Tuesday has no check-in card or row", (await page.getByTestId("reset-checkin").count()) === 0 && (await page.getByTestId("life-l-checkin").count()) === 0);
}
await shot("15-home-reset");
// Weekly schedule page
await page.getByTestId("open-schedule").click();
await page.getByTestId("week-schedule").waitFor();
const days7 = await page.locator('section[data-testid^="sched-"][aria-label]').count();
const monMorning = await page.getByTestId("sched-1-morning").innerText();
const monNight = await page.getByTestId("sched-1-night").innerText();
const tueMorning = await page.getByTestId("sched-2-morning").innerText();
const thuMorning = await page.getByTestId("sched-4-morning").innerText();
const thuNight = await page.getByTestId("sched-4-night").innerText();
const friMorning = await page.getByTestId("sched-5-morning").innerText();
const friNight = await page.getByTestId("sched-5-night").innerText();
const satMorning = await page.getByTestId("sched-6-morning").innerText();
const satNight = await page.getByTestId("sched-6-night").innerText();
const sunMorning = await page.getByTestId("sched-0-morning").innerText();
const sunNight = await page.getByTestId("sched-0-night").innerText();
ok("Weekly schedule shows Sunday to Saturday as MORNING and NIGHT checklists", days7 === 7 && monMorning.includes("Wake up at 7") && monNight.includes("Sleep") && /Breakup Lounge work, rest of the day/.test(monMorning), monMorning.slice(0, 240));
const opening = ["Wake up at 7", "Wash up", "Pray", "Take your supplements, with Adderall, Armour Thyroid, peptides, and creatine", "Read Bible verse for the day", "Mirroring"];
ok("every day's morning opens with Wake up at 7, Wash, Pray, supplements, verse, and Mirroring", [monMorning, tueMorning, thuMorning, friMorning, satMorning, sunMorning].every((txt) => opening.every((line) => txt.includes(line))) && ![monMorning, tueMorning, thuMorning, friMorning, satMorning, sunMorning].some((txt) => /Superman|5 min minimum|pray for others|wake up naturally|alarm 8:00|from the heart/i.test(txt)), monMorning.slice(0, 240));
ok("Mon-Thu mornings include trading, gym, dictionary word and Breakup Lounge; Pay self is Thursday only, after trading; Thu has no cold plunge", monMorning.includes("Cold plunge") && monMorning.includes("Shower") && !monMorning.includes("Shower (Monday") && monMorning.includes("Weekly body check-in: weigh-in, BMI, measurements, progress photo") && monMorning.includes("Track weight from 160 toward 125-130 lb.") && monMorning.includes("Sit down for charts and trade, hard stop") && !monMorning.includes("Pay self") && monMorning.includes("Dictionary word of the week (learn it; pick a fresh word Monday)") && monMorning.includes("Breakup Lounge work, rest of the day") && monMorning.includes("Work out, no rush") && !tueMorning.includes("Weekly body check-in") && !tueMorning.includes("Shower (Monday") && thuMorning.includes("Shower") && !thuMorning.includes("Weekly body check-in") && !thuMorning.includes("Cold plunge") && thuMorning.includes("Sit down for charts and trade, hard stop") && thuMorning.includes("Pay self") && !/payday/i.test(thuMorning));
ok("Mon and Thu nights are peptides, a physical book chapter, quiet time, and Sleep", monNight.includes("Take night peptides (empty stomach)") && monNight.includes("Read one chapter of a physical book") && monNight.includes("Thirty minutes of quiet time / red light mask") && !monNight.includes("on the couch") && !/quiet time with/i.test(monNight) && monNight.includes("Sleep") && thuNight.includes("Read one chapter of a physical book"));
ok("Friday morning is the 12-item beach-run timeline with Breakfast date and Beach run, no Pay self or Day trading window", friMorning.includes("Lime or lemon water (aminos optional, no food)") && friMorning.includes("Beach run") && !friMorning.includes("Key Biscayne") && !friMorning.includes("Miami Beach") && friMorning.includes("Neck work (10 min)") && friMorning.includes("Exfoliate feet") && friMorning.includes("Breakfast date") && friMorning.includes("Breakup Lounge work, rest of the day") && !friMorning.includes("Pay self") && !/payday/i.test(friMorning) && !friMorning.includes("Get dressed and ready") && !friMorning.includes("Rinse off") && !friMorning.includes("Breakfast near the beach") && !friMorning.includes("Leave for the beach") && !friMorning.includes("Sit down for charts") && !/tanning|Beach block/i.test(friMorning));
ok("Friday night is peptides, a physical book chapter, quiet time, and Sleep", friNight.includes("Take night peptides (empty stomach)") && friNight.includes("Read one chapter of a physical book") && friNight.includes("Thirty minutes of quiet time / red light mask") && friNight.includes("Sleep"));
ok("Saturday morning is 12 items: opening, outdoor run, cold plunge, neck, exfoliate, Cook and eat, no Head home", opening.every((line) => satMorning.includes(line)) && satMorning.includes("Run outdoors") && satMorning.includes("Cold plunge after the run") && satMorning.includes("Neck work (10 min)") && satMorning.includes("Exfoliate feet") && satMorning.includes("Cook and eat") && !satMorning.includes("Head home") && satMorning.includes("Breakup Lounge") && !satMorning.includes("Weekly body check-in") && !satMorning.includes("Weigh-in, body fat and BMI log") && !/wake up naturally|alarm 8:00/i.test(satMorning));
ok("Sunday morning is 12 items: outdoor run, neck, exfoliate once home, Nice breakfast, church, no Head home or cold plunge", opening.every((line) => sunMorning.includes(line)) && sunMorning.includes("Run outdoors") && sunMorning.includes("Neck work (10 min)") && sunMorning.includes("Exfoliate feet") && sunMorning.includes("once you're back home") && sunMorning.includes("Nice breakfast") && sunMorning.includes("Church") && sunMorning.includes("Breakup Lounge") && !sunMorning.includes("Head home") && !sunMorning.includes("Make a nice breakfast and eat") && !sunMorning.includes("Cold plunge") && !sunMorning.includes("Weekly body check-in") && !sunMorning.includes("Weigh-in, body fat and BMI log"));
ok("Saturday night is peptides, a physical book chapter, quiet time, and Sleep", satNight.includes("Take night peptides (empty stomach)") && satNight.includes("Read one chapter of a physical book") && satNight.includes("Thirty minutes of quiet time / red light mask") && satNight.includes("Sleep"));
ok("Sunday night is Weekly reflection, peptides, a physical book chapter, quiet time, and Sleep", /Weekly reflection/.test(sunNight) && sunNight.includes("Take night peptides (empty stomach)") && sunNight.includes("Read one chapter of a physical book") && sunNight.includes("Thirty minutes of quiet time / red light mask") && sunNight.includes("Sleep"));
ok("Reminders are pray-before-eat and posture only", (await page.getByTestId("sched-1-reminders").innerText()).includes("Pray before you eat (every time you eat)") && (await page.getByTestId("sched-1-reminders").innerText()).includes("Be aware of your posture") && !(await page.getByTestId("sched-1-reminders").innerText()).includes("Pickleball"));
ok("Additional lists Pickleball, Sports, Run, Scenic walk and Chill, unnumbered", (await page.getByTestId("sched-1-additional").innerText()).includes("Pickleball") && (await page.getByTestId("sched-1-additional").innerText()).includes("Sports") && (await page.getByTestId("sched-1-additional").innerText()).includes("Scenic walk") && (await page.getByTestId("sched-1-additional").innerText()).includes("Chill") && (await page.getByTestId("sched-0-additional").innerText()).includes("Pickleball"));
ok("Word of the week is on the schedule once and the basketball to-do card is gone", (await page.getByTestId("word-of-week").count()) === 1 && (await page.getByTestId("one-time-todos").count()) === 0);
await shot("16-schedule", true);
await page.goto(BASE + "/more/", { waitUntil: "networkidle" });
ok("More links to the Weekly schedule", (await page.getByTestId("more-schedule").getAttribute("href")).endsWith("/schedule/"));
// Settings: editable start date
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
await page.getByTestId("reset-start").fill("2026-12-07");
await page.waitForTimeout(300);
await page.goto(BASE + "/", { waitUntil: "networkidle" });
ok("editing the start date in Settings drives Day X of 90", (today < RESET_START ? /starts in/i : /Day \d+ of 90/).test(await page.getByTestId("reset-day").innerText()), await page.getByTestId("reset-day").innerText());
ok("monthly laser facial is gone even on the 1st of the month", await (async () => {
  const first = today.slice(0, 7) + "-01";
  if ((await page.getByTestId(`laser-mark-${first}`).count()) !== 0) return false;
  await page.getByTestId(first === today ? "day-today" : `day-${first}`).click();
  return (await page.getByTestId("life-laser").count()) === 0 && !(await page.getByTestId("daily-life").innerText()).includes("Laser facial");
})());


// Night + Pray before I eat + Posture tabs (rev 28)
await page.getByTestId("nav-night").click();
await page.getByTestId("night-page").waitFor();
const nightGot = (await page.getByTestId("night-list").locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());
ok("Night tab order is Word of the week, Arts and crafts, Exfoliate feet, Facial, Neck work, Quiet time", JSON.stringify(nightGot) === JSON.stringify(["Word of the week", "Arts and crafts", "Exfoliate feet", "Facial", "Neck work", "Quiet time / red light mask 30 minutes"]), nightGot.join(" | "));
ok("Word of the week keeps its Mon-Thu note", (await page.getByTestId("life-l-dict").innerText()).includes("1 new word a week"));
await page.getByTestId("nav-pray").click();
await page.getByTestId("pray-page").waitFor();
const prayText = await page.getByTestId("pray-page").innerText();
const prayLabels = (await page.getByTestId("pray-list").locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());
ok("Pray before I eat tab has only that item", JSON.stringify(prayLabels) === JSON.stringify(["Pray before I eat"]) && !/Things to remember|Be aware of your posture|Posture cue/i.test(prayText), prayLabels.join(" | "));
await page.getByTestId("nav-posture").click();
await page.getByTestId("posture-page").waitFor();
const postureText = (await page.getByTestId("posture-page").innerText()).replace(/\s+/g, " ").trim();
ok("Posture tab is header only, completely empty", postureText === "POSTURE" || postureText === "Posture", postureText);
ok("Posture tab has no list items or empty-state copy", (await page.getByTestId("posture-page").locator('[data-testid^="life-l-"]').count()) === 0 && !/nothing|empty|no items|placeholder|coming soon/i.test(postureText));

const realErrors = errors.filter((e) => !/youtube|ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(e));
ok("no page/console errors", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.pass);
writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ base: BASE, ranAt: new Date().toString(), results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
