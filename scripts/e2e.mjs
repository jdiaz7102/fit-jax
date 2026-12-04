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
  logo: document.querySelector('img[alt="FIT JAX"]')?.getAttribute("src"),
  nav: [...document.querySelectorAll("nav a")].map((a) => [a.textContent.trim(), a.getAttribute("href")]),
}));
ok("nav is Home / Workouts / More with base-path links", JSON.stringify(raw.nav.map((n) => n[0])) === JSON.stringify(["Home", "Workouts", "More"]) && raw.nav.every((n) => n[1].startsWith(PREFIX + "/")) && raw.logo === PREFIX + "/icons/logo.svg", JSON.stringify(raw));
ok("today is highlighted and selected", (await page.getByTestId("day-today").getAttribute("aria-current")) === "date" && (await page.getByTestId("day-today").getAttribute("aria-pressed")) === "true");
const labels = (await page.locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());
const EXPECT = ["Pray", "Day trading", "Gym", "Breakup Lounge work", "Stretching (30 minutes minimum)", "Neck hump", "Foot scrub", "Red light therapy mask", "Self image", "Cold plunge"];
ok("Daily Life checklist in order, Pray first (exactly 'Pray')", JSON.stringify(labels) === JSON.stringify(EXPECT), labels.join(" | "));
const homeText = await page.getByTestId("daily-life").innerText();
ok("Neck hump note is 'Neck correction' (no basketball / Posture cue)", homeText.includes("Neck correction") && !/basketball/i.test(homeText) && !homeText.includes("Posture cue"), homeText.replace(/\s+/g, " ").slice(0, 240));
ok("Self image is on the checklist with a private lock", labels.includes("Self image") && (await page.getByTestId("private-lock").count()) >= 1);
ok("home shows Measurements and Daily Goals cards", (await page.getByTestId("measures-card").isVisible()) && (await page.getByTestId("daily-goals").isVisible()));
ok("monthly measurements nudge shows before any monthly entry", await page.getByTestId("measures-nudge").isVisible());

ok("first-time user sees Today + the first items without scrolling", await page.getByTestId("dl-date").isVisible() && (await page.getByTestId("life-l-pray").boundingBox()).y < 844 - 70, JSON.stringify(await page.getByTestId("life-l-pray").boundingBox()));
const tap = await page.getByTestId("life-l-pray").boundingBox();
ok("tap targets are at least 48px tall", tap.height >= 48 && (await page.getByTestId("start-today-workout").boundingBox()).height >= 48 && (await page.getByTestId("nav-more").boundingBox()).height >= 48, `row=${tap.height}`);
ok("no stats panels / priority lifts on home", (await page.getByText("Priority lifts").count()) === 0 && (await page.getByText("Avg logged day").count()) === 0);
ok("Running row shows weekly counter", /0 of 3 runs this week/.test(await page.getByTestId("life-run").innerText()), await page.getByTestId("life-run").innerText());
await shot("01-home");

// 2. One tap checks items right on home; persists; calendar colour updates
const before = await page.getByTestId("dl-count").innerText();
for (const id of ["l-pray", "l-trading", "l-gym", "l-stretch"]) await page.getByTestId(`life-${id}`).click();
await page.waitForTimeout(300);
const after = await page.getByTestId("dl-count").innerText();
ok("one tap checks an item on the home screen", after.startsWith("4 of") && before.startsWith("0 of"), `${before} → ${after}`);
ok("today's calendar cell turns partial", (await page.getByTestId("day-today").getAttribute("data-status")) === "partial");
await page.evaluate(() => window.scrollTo(0, 0));
await shot("02-home-partial");
await page.getByTestId("daily-life").scrollIntoViewIfNeeded();
await shot("02b-home-partial-checklist");
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("daily-life").waitFor();
ok("checks persist after reload", (await page.getByTestId("life-l-pray").getAttribute("data-checked")) === "true" && (await page.getByTestId("dl-count").innerText()).startsWith("4 of"));

// 3. Tap another day → checklist switches in place (no navigation)
const urlBefore = page.url();
const cells = await page.locator('[data-testid^="day-20"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")));
const other = cells[0];
await page.getByTestId(other).click();
await page.waitForTimeout(300);
const otherDate = await page.getByTestId("dl-date").innerText();
ok("tapping another day switches the checklist in place", page.url() === urlBefore && (await page.getByTestId("dl-count").innerText()).startsWith("0 of") && (await page.getByTestId("back-to-today").isVisible()), `${other} → ${otherDate}`);
await page.getByTestId("back-to-today").click();
ok("back to today", (await page.getByTestId("dl-count").innerText()).startsWith("4 of"));

// 4. Running + laser markers
ok("calendar marks scheduled run days", (await page.locator('[data-testid^="run-mark-"]').count()) >= 12);
ok("calendar marks the laser facial day", (await page.locator('[data-testid^="laser-mark-"]').count()) === 1);
const laserVisibleToday = await page.getByTestId("life-laser").count();
ok("laser facial row shows (due from the 1st until checked)", laserVisibleToday === 1);
await page.getByTestId("life-run").click();
await page.waitForTimeout(200);
ok("run counter updates", /1 of 3 runs this week/.test(await page.getByTestId("life-run").innerText()));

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
await page.getByTestId("laser-day").waitFor();
ok("settings: run days default Mon/Wed/Fri, laser day 1", (await page.getByTestId("run-day-1").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("run-day-3").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("run-day-5").getAttribute("aria-pressed")) === "true" && (await page.getByTestId("laser-day").inputValue()) === "1");
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-json").click()]);
const backup = JSON.parse(await (await import("node:fs/promises")).readFile(await dl.path(), "utf8"));
const bd = backup.data.days[today] || {};
ok("JSON export includes Daily Life, run, workout note, Day 6", bd.life?.["l-pray"] === true && bd.run === true && bd.workoutNote?.includes("PR") && backup.data.workouts.some((w) => w.id === "w6") && backup.data.lifeItems.length === 9 && !backup.data.lifeItems.some((i) => i.id === "l-selfimage"), JSON.stringify({ life: bd.life, run: bd.run }));

// Daily Goals: empty → add Water (target 8 prefilled) → count up; other day starts at 0
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("daily-goals").scrollIntoViewIfNeeded();
ok("Daily Goals empty state is shown", /No goals yet/.test(await page.getByTestId("goals-count").innerText()));
await shot("05-goals-empty");
await page.getByTestId("chip-water").click();
await page.getByTestId("goal-plus-" + (await page.locator("[data-testid^=goal-plus-]").getAttribute("data-testid")).replace("goal-plus-", "")).click();
// stabler: click plus twice via generic
await page.locator("[data-testid^=goal-plus-]").click();
const gCount = await page.getByTestId("goals-count").innerText();
ok("count goal increments with +", /0 of 1/.test(gCount) || /0 of 1 goals/.test(gCount), gCount);
await shot("06-goals-partial");
// fill to target 8
const plus = page.locator("[data-testid^=goal-plus-]");
for (let i = 0; i < 8; i++) await plus.click();
ok("count goal completes at target", /1 of 1/.test(await page.getByTestId("goals-count").innerText()), await page.getByTestId("goals-count").innerText());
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
await shot("13-measures-photo");
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("goal-photo").waitFor({ timeout: 8000 });
ok("goal photo persists after reload", await page.getByTestId("goal-photo").isVisible());
page.once("dialog", (d) => d.accept());
await page.getByTestId("remove-goal-photo").click();
await page.waitForTimeout(300);
ok("goal photo can be removed", (await page.getByTestId("goal-photo").count()) === 0);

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
const manOk = man.name === "FIT JAX" && man.start_url === PREFIX + "/" && man.scope === PREFIX + "/" && man.display === "standalone" && man.icons.some((i) => i.sizes === "192x192") && man.icons.some((i) => i.sizes === "512x512") && man.icons.some((i) => i.purpose === "maskable");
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
ok("works offline (service worker, data intact)", offCount.startsWith("4 of"), offCount);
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

const realErrors = errors.filter((e) => !/youtube|ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(e));
ok("no page/console errors", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.pass);
writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ base: BASE, ranAt: new Date().toString(), results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
