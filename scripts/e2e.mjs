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

// 1. Home calendar
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("calendar-grid").waitFor();
const todayCell = page.getByTestId("day-today");
ok("calendar renders", await page.getByTestId("calendar-grid").isVisible());
const raw = await page.evaluate(() => ({
  logo: document.querySelector('img[alt="FIT JAX"]')?.getAttribute("src"),
  nav: [...document.querySelectorAll("nav a")].map((a) => a.getAttribute("href")),
}));
ok("logo and nav links use the base path", raw.logo === PREFIX + "/icons/logo.svg" && raw.nav.every((h) => h.startsWith(PREFIX + "/")), JSON.stringify(raw));
ok("today is highlighted", (await todayCell.getAttribute("aria-current")) === "date" && (await todayCell.getAttribute("href")).startsWith(PREFIX + "/day/") && (await todayCell.getAttribute("href")).includes(today), `href=${await todayCell.getAttribute("href")}`);
const monthNow = await page.getByTestId("month-label").innerText();
ok("month label is current month", monthNow.includes(String(now.getFullYear())), monthNow);
await shot("01-calendar-empty", false);
await page.getByTestId("next-month").click();
const m2 = await page.getByTestId("month-label").innerText();
await page.getByTestId("prev-month").click();
await page.getByTestId("prev-month").click();
const m0 = await page.getByTestId("month-label").innerText();
ok("month navigation works", m2 !== monthNow && m0 !== monthNow && m0 !== m2, `${m0} | ${monthNow} | ${m2}`);
await page.getByTestId("next-month").click();

// 2. Tap today → daily dashboard, morning routine
await todayCell.click();
await page.getByTestId("panel-morning").waitFor();
ok("tapping a date opens its dashboard", page.url().includes(`d=${today}`), page.url());
await page.getByTestId("morning-m-coffee").click();
await page.getByTestId("morning-m-creatine").click();
await page.getByTestId("weighin-input").fill("158.6");
await page.waitForTimeout(400);
ok("morning count updates", (await page.getByTestId("morning-count").innerText()) === "3/6", await page.getByTestId("morning-count").innerText());
await shot("02-day-morning");
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("panel-morning").waitFor();
const coffee = await page.getByTestId("morning-m-coffee").locator("input").isChecked();
const creatine = await page.getByTestId("morning-m-creatine").locator("input").isChecked();
const weighin = await page.getByTestId("weighin-input").inputValue();
ok("morning routine survives reload", coffee && creatine && weighin === "158.6", `coffee=${coffee} creatine=${creatine} weight=${weighin}`);

// 3. Hydration
await page.locator('[data-tab="hydration"]').click();
await page.getByTestId("panel-hydration").waitFor();
ok("10 × 8 oz servings shown", (await page.getByTestId("servings").locator("button").count()) === 10);
for (const i of [1, 2, 3]) await page.getByTestId(`serving-${i}`).click();
await page.getByTestId("custom-oz").fill("12");
await page.getByTestId("add-custom-oz").click();
await page.waitForTimeout(400);
const t1 = await page.getByTestId("water-total").innerText();
ok("hydration total = 3×8 + 12 = 36 oz", t1.startsWith("36"), t1.replace(/\s+/g, " "));
await shot("03-day-hydration");
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("panel-hydration").waitFor();
const t2 = await page.getByTestId("water-total").innerText();
const s3 = await page.getByTestId("serving-3").getAttribute("aria-pressed");
ok("hydration survives reload", t2.startsWith("36") && s3 === "true", t2.replace(/\s+/g, " "));
for (const i of [4, 5, 6, 7, 8, 9, 10]) await page.getByTestId(`serving-${i}`).click();
await page.waitForTimeout(300);
ok("goal reached pauses water reminders", await page.getByText("water reminders are paused").isVisible());

// 4. Other tabs (screenshots + basic interactions)
await page.locator('[data-tab="nutrition"]').click();
for (const m of ["breakfast", "lunch"]) for (const x of ["protein", "carbs", "fats"]) await page.getByTestId(`meal-${m}-${x}`).click();
await page.getByTestId("meal-dinner-protein").click();
await shot("04-day-nutrition");

await page.locator('[data-tab="workouts"]').click();
const sug = await page.getByTestId("suggested-workout").innerText();
ok("first suggestion is Day 1", sug === "Day 1", sug);
await shot("05-day-workouts-suggested");
await page.getByTestId("start-workout").click();
await page.getByTestId("active-workout").waitFor();
const row = page.getByTestId("set-w1-hipthrust-1");
await row.locator("input").nth(0).fill("135");
await row.locator("input").nth(1).fill("12");
await row.locator("label").click();
await page.getByTestId("video-toggle-w1-hipthrust").click();
await page.locator('iframe[title="Barbell Hip Thrusts demonstration"]').waitFor();
const src = await page.locator('iframe[title="Barbell Hip Thrusts demonstration"]').getAttribute("src");
ok("demo video embeds in-app", src.startsWith("https://www.youtube-nocookie.com/embed/"), src);
await page.locator('iframe[title="Barbell Hip Thrusts demonstration"]').scrollIntoViewIfNeeded();
await page.evaluate(() => window.scrollBy(0, -260));
await shot("06-day-workouts-active");
await page.getByTestId("complete-workout").click();

await page.locator('[data-tab="supplements"]').click();
await page.getByTestId("supp-s-creatine").click();
await shot("07-day-supplements");

await page.locator('[data-tab="peptides"]').click();
await page.getByTestId("peptide-disclaimer").waitFor();
ok("peptide log shows not-medical-advice note", await page.getByTestId("peptide-disclaimer").isVisible());
await page.getByTestId("pep-compound").selectOption("BPC-157");
await page.getByTestId("pep-amount").fill("250");
await page.getByTestId("pep-save").click();
ok("peptide entry saved", (await page.getByTestId("pep-entry").count()) === 1);
// Peptide log reminder: toggle on, time already passed → fires once with neutral text
await page.getByTestId("pep-reminder-time").fill("00:00");
await page.getByTestId("pep-reminder-BPC-157").click();
const notes = async () => JSON.parse((await page.evaluate(() => localStorage.getItem("__e2e_notes"))) || "[]").filter((n) => n.body === "Time to log your peptide entry");
await page.waitForFunction(() => (localStorage.getItem("__e2e_notes") || "").includes("Time to log your peptide entry"), null, { timeout: 8000 }).catch(() => {});
const n1 = await notes();
ok("peptide reminder toggle fires a neutral notification", n1.length === 1 && n1[0].icon === PREFIX + "/icons/icon-192.png" && n1[0].url.startsWith(PREFIX + "/day/") && !/BPC|GHK|TB-|MOTS|Ipam|CJC|Reta|\d+\s?(mg|mcg)/i.test(JSON.stringify(n1)), JSON.stringify(n1));
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("panel-peptides").waitFor();
await page.waitForTimeout(2500);
const n2 = await notes();
const stillOn = await page.getByTestId("pep-reminder-BPC-157").locator("input").isChecked();
const timeKept = await page.getByTestId("pep-reminder-time").inputValue();
ok("peptide reminder settings persist and fire once per day", n2.length === 1 && stillOn && timeKept === "00:00", `notes=${n2.length} on=${stillOn} time=${timeKept}`);
await page.getByTestId("schedule-paste").fill("Date,Compound,Note\n2026-12-01,BPC-157,from provider\n2026-12-02,GHK-Cu,from provider");
await page.getByTestId("schedule-import").click();
ok("schedule imported as reference", await page.getByText("Imported schedule").isVisible());
await page.evaluate(() => window.scrollTo(0, 0));
await shot("08-day-peptides");

await page.locator('[data-tab="goals"]').click();
await page.getByTestId("steps-input").fill("10450");
await page.getByTestId("sleep-input").fill("7.5");
await page.waitForTimeout(300);
await shot("09-day-goals");

await page.locator('[data-tab="body"]').click();
await page.getByTestId("meas-waist").fill("29.5");
await shot("10-day-body");
await page.getByTestId("photo-front").scrollIntoViewIfNeeded();
await shot("10b-day-body-photos");

await page.locator('[data-tab="notes"]').click();
await page.getByTestId("notes").fill("Felt strong on hip thrusts. Sleep was solid.");
await shot("11-day-notes", false);
await page.waitForTimeout(400);
const pct = await page.getByTestId("day-pct").innerText();
ok("day completion % reflects logging", parseInt(pct) > 50, pct);

// 5. Workouts page, Settings, Progress
await page.goto(BASE + "/workouts/", { waitUntil: "networkidle" });
await page.getByTestId("next-workout").waitFor();
const nxt = await page.getByTestId("next-workout").innerText();
ok("rotation advances to Day 2 after completing Day 1", nxt.startsWith("Day 2"), nxt);
await page.getByText("Day 1", { exact: true }).first().click();
await shot("12-workouts");
await page.goto(BASE + "/progress/", { waitUntil: "networkidle" });
await page.getByTestId("current-weight").waitFor();
ok("progress shows current weight", (await page.getByTestId("current-weight").innerText()) === "158.6");
await shot("13-progress");
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
await page.getByTestId("theme-dark").waitFor();
await shot("14-settings");

// 6. Backup export
const [dl] = await Promise.all([page.waitForEvent("download"), page.getByTestId("export-json").click()]);
const p = await dl.path();
const backup = JSON.parse(await (await import("node:fs/promises")).readFile(p, "utf8"));
ok("JSON backup export contains data", backup.app === "FIT JAX" && backup.data.days[today]?.notes?.includes("hip thrusts"));

// 7. Light mode persists
await page.getByTestId("theme-light").click();
await page.reload({ waitUntil: "networkidle" });
await page.getByTestId("theme-dark").waitFor();
ok("light mode persists across reload", (await page.evaluate(() => document.documentElement.dataset.theme)) === "light");
await shot("15-settings-light", false);
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("calendar-grid").waitFor();
await shot("16-calendar-light", false);
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
await page.getByTestId("theme-dark").click();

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
await page.goto(BASE + `/day/?d=${today}&tab=hydration`).catch(() => {});
await page.getByTestId("panel-hydration").waitFor({ timeout: 8000 }).catch(() => {});
const offlineTotal = await page.getByTestId("water-total").innerText().catch(() => "");
ok("works offline (served by service worker, data intact: 10×8 + 12 oz)", offlineTotal.startsWith("92"), offlineTotal.replace(/\s+/g, " "));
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

// 9. Demo month for a calendar screenshot with all colours (clearly demo data, separate context)
const demo = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
// DEMO_TODAY=YYYY-MM-DD fakes the clock so the demo month and "today" share one calendar view.
const DEMO_TODAY = process.env.DEMO_TODAY;
if (DEMO_TODAY) await demo.clock.setFixedTime(new Date(DEMO_TODAY + "T10:00:00"));
const demoToday = DEMO_TODAY || today;
const dp = await demo.newPage();
await dp.goto(BASE + "/", { waitUntil: "networkidle" });
await dp.getByTestId("calendar-grid").waitFor();
const seeded = await dp.evaluate(() => localStorage.getItem("fitjax:data:v1"));
await dp.addInitScript(([today, seeded, useCurrent]) => {
  if (sessionStorage.getItem("demo-seeded")) return;
  sessionStorage.setItem("demo-seeded", "1");
  const d = JSON.parse(seeded);
  const pad = (n) => String(n).padStart(2, "0");
  const base = new Date(today + "T12:00:00");
  const full = (wid) => ({
    morning: Object.fromEntries(d.morningHabits.map((h) => [h.id, true])),
    servings: Array(10).fill(true), waterExtras: [], waterGoalOz: 80,
    meals: { breakfast: { protein: true, carbs: true, fats: true }, lunch: { protein: true, carbs: true, fats: true }, dinner: { protein: true, carbs: true, fats: true }, snack: { protein: false, carbs: false, fats: false } },
    workout: wid === "rest" ? { kind: "rest", status: "completed", sets: {} } : { kind: "workout", workoutId: wid, status: "completed", sets: {} },
    supplements: Object.fromEntries(d.supplements.map((s) => [s.id, true])), goals: {}, steps: 11000, sleepHours: 7.5, notes: "",
  });
  const plan = ["w1", "w2", "rest", "w3", "w4", "partial", "w5", "rest-partial", "w1", "partial", "w2"];
  plan.forEach((p, i) => {
    const dt = useCurrent
      ? new Date(base.getFullYear(), base.getMonth(), [1, 2, 4, 5, 7, 8, 10, 12, 14, 16, 18][i]) // this month, before demo "today"
      : new Date(base.getFullYear(), base.getMonth() - 1, 4 + i * 2); // spread across last month
    const k = `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
    if (p === "partial") { const x = full("w1"); x.servings = Array(5).fill(true); x.workout = undefined; x.steps = 6000; d.days[k] = x; }
    else if (p === "rest-partial") { const x = full("rest"); x.servings = Array(4).fill(true); x.steps = 3000; d.days[k] = x; }
    else d.days[k] = full(p);
    d.weights[k] = +(160 - i * 0.4).toFixed(1);
  });
  localStorage.setItem("fitjax:data:v1", JSON.stringify(d));
}, [demoToday, seeded, !!DEMO_TODAY]);
await dp.reload({ waitUntil: "networkidle" });
await dp.getByTestId("calendar-grid").waitFor();
if (!DEMO_TODAY) await dp.getByTestId("prev-month").click();
const statuses = await dp.locator("[data-status]").evaluateAll((els) => els.map((e) => e.getAttribute("data-status")));
if (DEMO_TODAY) ok("demo calendar highlights (fake) today", (await dp.getByTestId("day-today").getAttribute("href")).includes(DEMO_TODAY));
ok("calendar shows complete/partial/rest states (demo data)", ["complete", "partial", "rest"].every((s) => statuses.includes(s)), [...new Set(statuses)].join(","));
await dp.waitForTimeout(250);
await dp.screenshot({ path: `${OUT}/17-calendar-demo-month.png`, fullPage: false });
await dp.goto(BASE + "/progress/", { waitUntil: "networkidle" });
await dp.getByTestId("weight-chart").waitFor();
await dp.waitForTimeout(250);
await dp.screenshot({ path: `${OUT}/18-progress-demo-chart.png`, fullPage: false });
await demo.close();

const realErrors = errors.filter((e) => !/youtube|ERR_INTERNET_DISCONNECTED|Failed to load resource/i.test(e));
ok("no page/console errors", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.pass);
writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ base: BASE, ranAt: new Date().toString(), results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
