// End-to-end check of the static build (served from ./out) in headless Chrome at iPhone width.
// Usage: node scripts/serve-subpath.mjs 3102 /fit-jax & BASE_URL=http://127.0.0.1:3102 BASE_PATH=/fit-jax node scripts/e2e.mjs
import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync, copyFileSync } from "node:fs";

const ORIGIN = (process.env.BASE_URL || "http://127.0.0.1:3102").replace(/\/+$/, "");
const PREFIX = (process.env.BASE_PATH || "/fit-jax").replace(/\/+$/, "");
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
const page = await ctx.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const TEST_PIN = "2468";
let currentPin = TEST_PIN;
const dismissPin = async () => {
  const dlg = page.getByTestId("photo-pin-dialog");
  if (!(await dlg.isVisible().catch(() => false))) return;
  const text = await dlg.innerText();
  await page.getByTestId("photo-pin-input").fill(currentPin);
  if (/Create a 4-digit PIN/.test(text) && (await page.getByTestId("photo-pin-confirm").count())) {
    await page.getByTestId("photo-pin-confirm").fill(currentPin);
  }
  await page.getByTestId("photo-pin-submit").click();
  await dlg.waitFor({ state: "hidden", timeout: 8000 });
};
const openGroups = async (groups = ["morning", "afternoon", "night", "reminders"]) => {
  await dismissPin();
  for (const g of groups) {
    if ((await page.getByTestId(`life-group-panel-${g}`).count()) === 0) {
      await page.getByTestId(`life-group-toggle-${g}`).click();
    }
  }
};

const labelsIn = async (group) =>
  (await page.getByTestId(`life-group-panel-${group}`).locator('[data-testid^="life-l-"] span.font-semibold').allInnerTexts()).map((t) => t.trim());

const shot = async (name, dest, full = false) => {
  await page.waitForTimeout(250);
  const p = `${OUT}/${name}.png`;
  await page.screenshot({ path: p, fullPage: full });
  if (dest) copyFileSync(p, dest);
  return p;
};

const copyShot = (src, dest) => {
  try { copyFileSync(src, dest); } catch {}
};

// --- Migration seed (old running / check-in / cook / self-image still in storage) ---
const DATA_KEY = "fitjax:data:v1";
await ctx.addInitScript(({ key, today }) => {
  if (sessionStorage.getItem("__e2e_seeded")) return;
  sessionStorage.setItem("__e2e_seeded", "1");
  localStorage.setItem(key, JSON.stringify({
    version: 1,
    rev: 28,
    settings: { resetStart: "2026-12-07" },
    lifeItems: [
      { id: "l-running", label: "Running", active: true, group: "afternoon" },
      { id: "l-checkin", label: "Monday check-in", active: true, days: [1] },
      { id: "l-cook", label: "Cook or meal prep", active: true },
      { id: "l-selfimage", label: "Self image", active: true, private: true },
      { id: "l-pray-meal", label: "Pray before I eat", active: true },
    ],
    days: {
      [today]: {
        life: { "l-gym": true, "l-running": true, "l-selfimage": true },
        runningNote: "2 miles around the park",
        gymDone: true,
        runDone: true,
        selfImageText: "I feel strong today",
      },
    },
  }));
  navigator.serviceWorker?.getRegistrations?.().then((rs) => rs.forEach((r) => r.unregister()));
}, { key: DATA_KEY, today });
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.getByTestId("daily-life").waitFor();
await page.waitForTimeout(400);

const stored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), DATA_KEY);
const day = stored.days[today];
ok("migration: rev 30", stored.rev === 30, String(stored.rev));
ok("migration: l-running dropped", !stored.lifeItems.some((i) => i.id === "l-running"));
ok("migration: l-checkin dropped", !stored.lifeItems.some((i) => i.id === "l-checkin"));
ok("migration: l-cook dropped", !stored.lifeItems.some((i) => i.id === "l-cook"));
ok("migration: runningNote dropped", !("runningNote" in (day || {})));
ok("migration: gymDone/runDone kept", day?.gymDone === true && day?.runDone === true);
ok("migration: selfImageText kept", day?.selfImageText === "I feel strong today");
ok("migration: Self image inactive", stored.lifeItems.some((i) => i.id === "l-selfimage" && i.active === false));
ok("migration: Pray before I eat reactivated in Reminders", stored.lifeItems.some((i) => i.id === "l-pray-meal" && i.active === true && i.group === "reminders"));
ok("migration: Posture added as l-posture-reminder", stored.lifeItems.some((i) => i.id === "l-posture-reminder" && i.active === true && i.group === "reminders" && i.label === "Posture") && !stored.lifeItems.some((i) => i.id === "l-posture" || i.id === "l-posture-aware"));

const raw = await page.evaluate(() => ({
  logo: document.querySelector('img[alt="JaxFit"]')?.getAttribute("src"),
  nav: [...document.querySelectorAll("nav a")].map((a) => [a.textContent.trim().replace(/\s+/g, " "), a.getAttribute("href")]),
  navClass: document.querySelector("nav ul")?.className || "",
}));
const NAV = ["Home", "Workouts", "Streak", "Water", "Word", "More"];
ok("nav is Home, Workouts, Streak, Water, Word, More", JSON.stringify(raw.nav.map((n) => n[0])) === JSON.stringify(NAV) && raw.nav.every((n) => n[1].startsWith(PREFIX + "/")) && raw.logo === PREFIX + "/icons/logo.svg", JSON.stringify(raw.nav));
ok("nav uses comfortable 6-column sizing", raw.navClass.includes("grid-cols-6"), raw.navClass);
const navBox = await page.getByTestId("nav-more").boundingBox();
ok("nav targets are at least 48px tall", navBox && navBox.height >= 48, JSON.stringify(navBox));
ok("no Night / Pray / Posture tabs", raw.nav.every((n) => !["Night", "Pray before I eat", "Posture"].includes(n[0])));
ok("Home has no calendar, reset card, goals, or measurements card",
  (await page.getByTestId("calendar-grid").count()) === 0 &&
  (await page.getByTestId("reset-card").count()) === 0 &&
  (await page.getByTestId("reset-day").count()) === 0 &&
  (await page.getByTestId("daily-goals").count()) === 0 &&
  (await page.getByTestId("measures-card").count()) === 0 &&
  (await page.getByTestId("selfimage-text").count()) === 0 &&
  (await page.getByTestId("pep-day-summary").count()) === 0);

const groupToggles = await page.locator('[data-testid^="life-group-toggle-"]').evaluateAll((els) => els.map((e) => e.getAttribute("data-testid").replace("life-group-toggle-", "")));
ok("Home has Morning, Afternoon, Night, and Reminders groups", JSON.stringify(groupToggles) === JSON.stringify(["morning", "afternoon", "night", "reminders"]), groupToggles.join(" | "));

await openGroups();
const wd = now.getDay();
const morningExpect = ["Pray", "Supplements", "Read Bible", "Inversion table", "Cold plunge", "Morning sunlight", "Peptides", "Breakfast", "Watch a sermon", "Mirroring", "Day trading prayer", "Day trading"].filter((l) => {
  if (l === "Day trading" || l === "Day trading prayer") return wd >= 1 && wd <= 4;
  if (l === "Cold plunge") return [1, 2, 3, 6].includes(wd);
  return true;
});
const afternoonExpect = ["Creatine", "Aminos", "Gym", "Stretching 30 minutes", "Lunch", "Audiobook", "Money workbook", "App Dev"];
const nightExpect = ["Word of the week", "Arts and crafts", "Exfoliate feet", "Facial", "Neck work", "Quiet time / red light mask 30 minutes"].filter((l) => {
  if (l === "Word of the week") return wd >= 1 && wd <= 4;
  return true;
});
const morning = await labelsIn("morning");
const afternoon = await labelsIn("afternoon");
const night = await labelsIn("night");
ok("Morning order", JSON.stringify(morning) === JSON.stringify(morningExpect), morning.join(" | "));
ok("Afternoon order has no standalone Running", JSON.stringify(afternoon) === JSON.stringify(afternoonExpect), afternoon.join(" | "));
ok("Night order includes Neck work and Exfoliate feet", JSON.stringify(night) === JSON.stringify(nightExpect), night.join(" | "));
const remindersExpect = ["Pray before I eat", "Posture"];
const reminders = await labelsIn("reminders");
ok("Reminders order is Pray before I eat, then Posture", JSON.stringify(reminders) === JSON.stringify(remindersExpect), reminders.join(" | "));
const allLabels = [...morning, ...afternoon, ...night, ...reminders];
ok("Home checklist has no Self image, Monday check-in, Cook, or standalone Running",
  !allLabels.includes("Self image") && !allLabels.includes("Monday check-in") && !allLabels.includes("Cook or meal prep") && !allLabels.includes("Running"));
ok("Reminders uses a sparkle icon, not a bell or heart",
  (await page.getByTestId("life-group-reminders").locator('[data-icon="sparkle"]').count()) >= 1 &&
  (await page.getByTestId("life-group-reminders").locator('[data-icon="bell"], [data-icon="heart"]').count()) === 0);
ok("Gym checkboxes kept after migration, no running note",
  (await page.getByTestId("gym-done-check").getAttribute("data-checked")) === "true" &&
  (await page.getByTestId("gym-run-check").getAttribute("data-checked")) === "true" &&
  (await page.getByTestId("life-l-running").count()) === 0 &&
  (await page.getByTestId("running-note").count()) === 0);
ok("Peptides row opens check-in", (await page.getByTestId("peptide-open").count()) === 1);
await page.getByTestId("peptide-open").click();
await page.getByTestId("peptide-panel").waitFor();
ok("Peptide panel opens from Home", (await page.getByTestId("peptide-panel").count()) === 1);
await page.getByTestId("peptide-week-toggle").click();
const weekText = await page.getByTestId("peptide-week").innerText();
ok("Full week peptide schedule lists every weekday",
  /Sunday/.test(weekText) && /Monday/.test(weekText) && /Tuesday/.test(weekText) && /Wednesday/.test(weekText) && /Thursday/.test(weekText) && /Friday/.test(weekText) && /Saturday/.test(weekText) &&
  weekText.includes("Retatrutide 2 mg (50 units)") &&
  weekText.includes("MOTS-C 2.5 mg (50 units)") &&
  weekText.includes("Ipamorelin 200 mcg (4 units)") &&
  weekText.includes("No peptides scheduled"),
  weekText.replace(/\s+/g, " ").slice(0, 400));

// Screenshots: all four groups collapsed
for (const g of ["morning", "afternoon", "night", "reminders"]) {
  const panel = page.getByTestId(`life-group-panel-${g}`);
  if (await panel.count()) await page.getByTestId(`life-group-toggle-${g}`).click();
}
await shot("fitjax-home-v30", "/workspace/fitjax-home-v30.png");
await shot("fitjax-nav", "/workspace/fitjax-nav.png");
await shot("fitjax-home", "/workspace/fitjax-home.png");

// One group expanded + Reminders close-up (header at top of the viewport so checkboxes are visible)
await openGroups(["afternoon"]);
await page.getByTestId("life-group-afternoon").evaluate((el) => el.scrollIntoView({ block: "start", inline: "nearest" }));
await shot("fitjax-afternoon", "/workspace/fitjax-afternoon.png");
await shot("fitjax-home-v30-open", "/workspace/fitjax-home-v30-open.png");
await openGroups(["reminders"]);
await page.getByTestId("life-group-reminders").evaluate((el) => el.scrollIntoView({ block: "start", inline: "nearest" }));
await shot("fitjax-home-v30-reminders", "/workspace/fitjax-home-v30-reminders.png");

// More
await page.getByTestId("nav-more").click();
await page.getByTestId("more-today").waitFor();
const moreToday = (await page.getByTestId("more-today").locator("a").allInnerTexts()).map((t) => t.split("\n")[0].trim());
const moreSetup = (await page.getByTestId("more-setup").locator("a").allInnerTexts()).map((t) => t.split("\n")[0].trim());
ok("More Today in detail order", JSON.stringify(moreToday) === JSON.stringify(["Hydration", "Peptide log", "Personal notes", "Today's workout and notes"]), moreToday.join(" | "));
ok("More has no removed rows or Daily goals/habits",
  (await page.getByTestId("more-measures").count()) === 0 &&
  (await page.getByTestId("more-goals").count()) === 0 &&
  (await page.getByTestId("more-schedule").count()) === 0 &&
  (await page.getByTestId("more-morning").count()) === 0 &&
  (await page.getByTestId("more-nutrition").count()) === 0 &&
  (await page.getByTestId("more-supplements").count()) === 0 &&
  (await page.getByTestId("more-workouts").count()) === 0 &&
  !(await page.locator("h2").allInnerTexts()).some((t) => t.trim() === "Measurements") &&
  !/Daily goals|Daily habits|Morning routine|Nutrition|Workout program/.test((await page.getByTestId("more-today").innerText()) + "\n" + (await page.getByTestId("more-setup").innerText())));
ok("Weekly weigh-in is a tappable row, not a dropdown or inline form",
  (await page.getByTestId("more-weekly-weighin").innerText()).includes("Weekly weigh-in, Monday morning") &&
  (await page.getByTestId("weekly-weigh-in").count()) === 0 &&
  (await page.getByTestId("weekly-weighin-weight").count()) === 0);
ok("Progress, Settings, and Backup are plain rows, not dropdowns",
  (await page.getByTestId("more-progress").count()) === 1 &&
  (await page.getByTestId("more-settings").count()) === 1 &&
  (await page.getByTestId("more-backup").count()) === 1 &&
  JSON.stringify(moreSetup) === JSON.stringify(["Weekly weigh-in, Monday morning", "Progress photos and charts", "Settings", "Backup and export"]),
  moreSetup.join(" | "));
ok("Monthly pictures is a collapsed dropdown with no photos visible",
  (await page.getByTestId("monthly-pictures-title").innerText()).trim() === "Monthly pictures" &&
  (await page.getByTestId("monthly-pictures-panel").count()) === 0 &&
  (await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').count()) === 0 &&
  (await page.getByTestId("monthly-picture-date").count()) === 0);

// PIN gate: first expand creates a PIN; locked state shows no images
await page.getByTestId("monthly-pictures-toggle").click();
await page.getByTestId("photo-pin-dialog").waitFor();
ok("First Monthly pictures expand prompts Create a 4-digit PIN", /Create a 4-digit PIN/.test(await page.getByTestId("photo-pin-dialog").innerText()));
await page.getByTestId("photo-pin-input").fill(TEST_PIN);
await page.getByTestId("photo-pin-confirm").fill(TEST_PIN);
await page.getByTestId("photo-pin-submit").click();
await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
await page.getByTestId("monthly-pictures-panel").waitFor();
ok("Right PIN reveals Monthly pictures contents", (await page.getByTestId("monthly-pictures-panel").count()) === 1 && (await page.getByTestId("monthly-picture-date").count()) === 1);
ok("Monthly pictures library picker accepts multiple image files",
  (await page.getByTestId("checkin-file-monthly").getAttribute("multiple")) !== null &&
  ((await page.getByTestId("checkin-file-monthly").getAttribute("accept")) || "").includes("image/*"));
ok("Change PIN is inside the unlocked box", (await page.getByTestId("monthly-pictures-change-pin").count()) === 1);
const tinyPng = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
await page.getByTestId("checkin-file-monthly").setInputFiles([
  { name: "one.png", mimeType: "image/png", buffer: tinyPng },
  { name: "two.png", mimeType: "image/png", buffer: tinyPng },
  { name: "three.png", mimeType: "image/png", buffer: tinyPng },
]);
await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').nth(2).waitFor({ timeout: 20000 });
const adding = page.getByTestId("monthly-pictures-adding");
if (await adding.count()) await adding.waitFor({ state: "hidden", timeout: 20000 });
ok("Monthly pictures saves 3 files from one library pick",
  (await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').count()) === 3,
  String(await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').count()));

// Relock on collapse; wrong PIN fails; right PIN reveals again
await page.getByTestId("monthly-pictures-toggle").click();
ok("Collapse hides photos and relocks",
  (await page.getByTestId("monthly-pictures-panel").count()) === 0 &&
  (await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').count()) === 0);
await page.getByTestId("monthly-pictures-toggle").click();
await page.getByTestId("photo-pin-dialog").waitFor();
await page.getByTestId("photo-pin-input").fill("0000");
await page.getByTestId("photo-pin-submit").click();
ok("Wrong PIN fails and shows no images",
  (await page.getByTestId("photo-pin-error").count()) === 1 &&
  (await page.getByTestId("monthly-pictures-panel").count()) === 0);
await page.getByTestId("photo-pin-input").fill(TEST_PIN);
await page.getByTestId("photo-pin-submit").click();
await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
await page.getByTestId("monthly-pictures-panel").waitFor();
ok("Correct PIN reveals previously saved photos", (await page.locator('[data-testid="monthly-photo-list"] li[data-testid^="monthly-photo-"]').count()) === 3);

// Change PIN
currentPin = "1357";
await page.getByTestId("monthly-pictures-change-pin").click();
await page.getByTestId("photo-pin-dialog").waitFor();
await page.getByTestId("photo-pin-current").fill(TEST_PIN);
await page.getByTestId("photo-pin-input").fill(currentPin);
await page.getByTestId("photo-pin-confirm").fill(currentPin);
await page.getByTestId("photo-pin-submit").click();
await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
await page.getByTestId("monthly-pictures-toggle").click(); // collapse, lock
await page.getByTestId("monthly-pictures-toggle").click();
await page.getByTestId("photo-pin-dialog").waitFor();
await page.getByTestId("photo-pin-input").fill(TEST_PIN);
await page.getByTestId("photo-pin-submit").click();
ok("Old PIN is rejected after Change PIN", (await page.getByTestId("photo-pin-error").count()) === 1);
await page.getByTestId("photo-pin-input").fill(currentPin);
await page.getByTestId("photo-pin-submit").click();
await page.getByTestId("photo-pin-dialog").waitFor({ state: "hidden" });
await page.getByTestId("monthly-pictures-panel").waitFor();
ok("New PIN unlocks Monthly pictures", (await page.getByTestId("monthly-pictures-panel").count()) === 1);
await page.getByTestId("monthly-pictures-toggle").click(); // collapse for the More screenshot
ok("More has no Other measurements row", (await page.getByTestId("more-other-measures").count()) === 0 && !moreSetup.includes("Other measurements"));
await shot("fitjax-more", "/workspace/fitjax-more.png", true);

await page.goto(BASE + "/measures/", { waitUntil: "networkidle" });
await dismissPin();
ok("/measures/ still has Weekly weigh-in and no Other measurements UI",
  (await page.getByTestId("weekly-weigh-in-title").innerText()).trim() === "Weekly weigh-in, Monday morning" &&
  (await page.getByTestId("other-measurements-title").count()) === 0 &&
  (await page.getByTestId("log-monthly").count()) === 0 &&
  (await page.getByTestId("monthly-form").count()) === 0 &&
  !/Other measurements/.test(await page.locator("body").innerText()));

// Settings: no 90 Day Reset start date
await page.goto(BASE + "/settings/", { waitUntil: "networkidle" });
const settingsText = await page.locator("body").innerText();
ok("Settings has no 90 Day Reset start date", !/90 Day Reset/.test(settingsText) && (await page.getByTestId("reset-start").count()) === 0);
const goalsCard = await page.getByText("Goals", { exact: true }).locator("..").innerText().catch(async () => {
  const t = await page.locator("body").innerText();
  return t;
});
ok("Settings Goals shows Water, Start weight, Goal weight, Sleep — not Protein",
  /Water goal/.test(settingsText) && /Start weight/.test(settingsText) && /Goal weight/.test(settingsText) && /Sleep goal/.test(settingsText) &&
  !/Protein min/.test(settingsText) && !/Protein max/.test(settingsText));
ok("Settings still has the Daily habits editor", /Daily habits \(morning routine\)/i.test(settingsText));
await page.getByRole("heading", { name: /^Goals$/i }).evaluate((el) => el.scrollIntoView({ block: "start", inline: "nearest" })).catch(() => {});
await shot("fitjax-goals", "/workspace/fitjax-goals.png");


// Redirects
for (const [path, expectPath] of [["/night/", "/"], ["/pray/", "/"], ["/posture/", "/"], ["/schedule/", "/"], ["/checkin/", "/progress/"]]) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  const here = new URL(page.url()).pathname.replace(/\/+$/, "") || "/";
  const want = (PREFIX + expectPath).replace(/\/+$/, "") || "/";
  ok(`${path} redirects toward ${expectPath}`, here === want || here.endsWith(expectPath.replace(/\/+$/, "")), `${here} vs ${want}`);
}

// 90 Day Reset should not render on leftover card routes
for (const path of ["/", "/more/", "/measures/", "/settings/", "/progress/", "/day/", "/workouts/", "/streak/", "/water/", "/word/"]) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await dismissPin();
  const t = await page.locator("body").innerText();
  const hasResetUi = /90 Day Reset|Day \d+ of 90|Monthly weigh-in|Next check-in/.test(t);
  ok(`no 90 Day Reset UI on ${path}`, !hasResetUi, hasResetUi ? t.replace(/\s+/g, " ").slice(0, 200) : "");
}

// Other measurements must not render on any current route
for (const path of ["/", "/more/", "/measures/", "/settings/", "/progress/", "/day/", "/day/?tab=body", "/workouts/", "/streak/", "/water/", "/word/"]) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await dismissPin();
  const t = await page.locator("body").innerText();
  ok(`no Other measurements UI on ${path}`, !/Other measurements/.test(t) && (await page.getByTestId("more-other-measures").count()) === 0 && (await page.getByTestId("other-measurements-title").count()) === 0 && (await page.getByTestId("open-measures").count()) === 0, /Other measurements/.test(t) ? t.replace(/\s+/g, " ").slice(0, 200) : "");
}

// Body progress must not render on any current route
for (const path of ["/", "/more/", "/measures/", "/settings/", "/progress/", "/day/", "/day/?tab=body", "/workouts/", "/streak/", "/water/", "/word/"]) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await dismissPin();
  const t = await page.locator("body").innerText();
  ok(`no Body progress UI on ${path}`, !/Body progress/i.test(t) && (await page.getByTestId("more-body").count()) === 0 && (await page.locator('[data-tab="body"]').count()) === 0, /Body progress/i.test(t) ? t.replace(/\s+/g, " ").slice(0, 200) : "");
}

// Water tab still present
await page.goto(BASE + "/water/", { waitUntil: "networkidle" });
await shot("fitjax-water", "/workspace/fitjax-water.png", true);
ok("Water tab still loads", /water/i.test(await page.locator("body").innerText()) && (await page.getByTestId("nav-water").count()) === 1);

const realErrors = errors.filter((e) => !/youtube|ERR_INTERNET_DISCONNECTED|Failed to load resource|hydration|ResizeObserver/i.test(e));
ok("no page/console errors", realErrors.length === 0, realErrors.slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.pass);
writeFileSync(`${OUT}/e2e-results.json`, JSON.stringify({ base: BASE, ranAt: new Date().toString(), results }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
