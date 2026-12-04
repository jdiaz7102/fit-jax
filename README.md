# FIT JAX

**Everything fitness. One place.** A mobile-first, local-first fitness and wellness PWA for iPhone (Safari → Add to Home Screen).

- Next.js 16 (App Router, `output: "export"`) + TypeScript + Tailwind CSS 4
- **No server, no database, no accounts, no env vars.** All data stays on the device:
  - structured data → `localStorage` (one JSON document, key `fitjax:data:v1`)
  - progress photos → IndexedDB (`fitjax` DB, `photos` store), never uploaded
- Everything goes through `src/lib/storage.ts` (`StorageAdapter`), so a synced backend can be added later as another adapter without touching UI code.
- JSON backup export/import (optionally including photos) in Settings.

## Design

Charcoal/near-black backgrounds, white text, Inter + Barlow Condensed. Electric lime `#C6FF00` (light mode `#B6F500`, with dark olive `#3F6B00` for text) marks highlights and completed states. Hot orange `#FF5A1F` → red `#FF3B30` is used for progress bars, primary buttons and partial days, and gray for rest days. All colors are CSS variables in `src/app/globals.css`.

## Features

| Area | What's there |
|---|---|
| Home | Interactive monthly calendar, today highlighted, month navigation, tap a date to open it. Teal = 100% complete, amber = partial, gray = rest day (not 100%), daily completion % on each day, month stats. |
| Daily dashboard (`/day/?d=YYYY-MM-DD&tab=…`) | Tabs: Morning Routine, Hydration, Nutrition, Workouts, Supplements, Peptide Log, Daily Goals, Body Progress, Notes. Prev/next day, completion ring. History saves automatically. |
| Morning routine | Weigh-in (with weight field), coffee, protein cake/breakfast, creatine, amino acids, morning supplements. Editable in Settings. |
| Hydration | 80 oz goal, 10 × 8 oz servings, progress bar, custom amounts, per-day adjustable goal (+ "make default"), reminders at 7:30, 9:00, 10:30, 12:00, 1:30, 3:00, 4:30, 6:00, 7:00, 8:00. Reminders stop once the day's goal is met. |
| Nutrition | Breakfast, lunch, dinner, optional snack, each with Protein / Carbs / Fats checkboxes. Protein goal 120–140 g shown, with no gram/calorie/macro/sugar tracking. Editable meal reminders. |
| Workouts | Five-day rotation, not tied to weekdays. Suggests the workout after the last **completed** one; rest days and unfinished sessions don't advance it. Pick a different day, take a rest day, log weight and reps, check off sets, see last time's numbers, Day 3 cardio choice, priority lifts starred (hip thrusts, RDLs, lat pulldowns, lateral raises). In-app demo videos (see below). Full editor on the Workouts page. |
| Supplements | Morning/afternoon/evening, checkboxes, add/rename/archive, reminders, recent history. Creatine and amino acids preloaded. |
| Peptide log | Private record only: compound, date, time, amount, unit, concentration, notes. Preloaded compounds: Retatrutide, BPC-157, GHK-Cu, TB-500, MOTS-C, Ipamorelin, CJC-1295 (more can be added). Import an existing schedule (CSV/TSV paste or file) as a read-only reference table. **No dosing recommendations or calculators.** Neutral "not medical advice" note. Optional **log reminder**: a per-compound on/off toggle and one reminder time (default 8:00 AM). It fires at most once a day, while the app is open, with the neutral text "Time to log your peptide entry" (no names or amounts). Permission is requested when you switch it on, and a blocked permission is explained. |
| Daily goals | 10,000+ steps, 80 oz water, protein-rich meals, creatine, 7–8 h sleep, workout or rest day. Water, protein, creatine and workout are checked automatically from the other tabs. Custom manual goals can be added. |
| Body progress | Start 160 lb, goal 130 lb, daily weigh-in, weight graph with goal line, weekly front/side/back photos (on device only), side-by-side comparison, waist/hip/thigh/arm measurements, weekly and monthly summaries. |
| Settings | Water goal, serving size, weights, protein, steps, sleep, dark/light mode, week start, notifications, hydration/meal/supplement reminder times, daily habits, daily goals, supplements, workouts/exercises (via Workouts → Edit), backup export/import, erase all data, iPhone install steps. |
| PWA | `manifest.webmanifest` (start_url `/`, scope `/`, standalone), 180/192/512 + maskable icons generated from `brand/fitjax-logo.svg`, iOS meta tags, safe-area insets, service worker (`public/sw.js`) with offline app shell. |

## Run locally

```bash
npm install
npm run dev            # http://localhost:3100 (service worker only registers in production builds)
```

## Verify

```bash
npm run verify         # eslint + tsc + vitest + next build
npx serve out -l 3101  # serve the static build
npm run e2e            # Playwright (playwright-core + local Chrome) against http://127.0.0.1:3101
```

`npm run e2e` uses `/usr/bin/google-chrome` (set `CHROME=/path/to/chrome` to change it). It writes 390 px screenshots and `e2e-results.json` to `screenshots-fitjax/`.

## Deploy (static, any host; Vercel recommended)

- **Build command:** `npm run build`
- **Output directory:** `out`
- **Install command:** `npm install`
- **Env vars:** none

`vercel.json` sets `framework: null` (plain static), the build/output settings, `trailingSlash`, `Cache-Control: no-cache` + `Service-Worker-Allowed: /` for `/sw.js`, and `Content-Type: application/manifest+json` for the manifest.

Vercel steps (done by the owner):
1. Push this folder to a **new** Git repo (it's standalone, with no links to any other project).
2. In Vercel, **Add New → Project**, import that repo. Leave the defaults; `vercel.json` supplies the build command and the `out` directory. No env vars.
3. Deploy, then open the `https://<project>.vercel.app` URL.
   - Or skip Git: `npm run build && npx vercel deploy out --prod` from a logged-in Vercel CLI.
4. Optional: add a custom domain. HTTPS is required for the service worker and notifications; Vercel provides it.

## GitHub Pages (sub-path hosting)

The app can be served from a sub-path such as `https://<user>.github.io/fit-jax/`:

```bash
npm run build:pages        # = NEXT_PUBLIC_BASE_PATH=/fit-jax npm run build (output: out/)
npm run serve:pages        # local check at http://127.0.0.1:3102/fit-jax/ (mimics GitHub Pages)
BASE_URL=http://127.0.0.1:3102 BASE_PATH=/fit-jax npm run e2e
```

- `NEXT_PUBLIC_BASE_PATH` sets Next's `basePath`/`assetPrefix`. Unset means a root build (Vercel / custom domain).
- `src/lib/paths.ts` `asset()` prefixes raw URLs (logo, metadata icons, manifest link, SW registration, notification icons). `<Link>`/router URLs are prefixed by Next automatically.
- `scripts/postbuild.mjs` runs after every `npm run build`. It rewrites `out/manifest.webmanifest` (id, start_url, scope, icons) for the base path and writes `out/.nojekyll` so Pages serves `_next/`.
- `public/sw.js` reads its base path from its registration scope, so the same file works at the root or under `/fit-jax/`.
- GitHub Pages can't set custom headers. `sw.js` and the manifest get Pages' default `Cache-Control: max-age=600`, so a new deploy can take about 10 minutes to reach installed apps (the SW cache name is bumped on changes).

## Install on iPhone

1. Open the deployed URL in **Safari**.
2. Tap **Share** → **Add to Home Screen**, keep **Open as Web App** on, then tap **Add**.
3. Launch FIT JAX from the Home Screen. It opens full-screen (standalone) and works offline.
4. For reminders: in the installed app, go to **Settings → Notifications → Reminders on** and allow notifications (iOS 16.4+).

**Storage note:** the Home Screen app has its own storage, separate from Safari tabs. Use the installed app day to day, and **Export JSON** regularly (Settings → Backup). Deleting the Home Screen app or clearing Safari website data erases local data. The app calls `navigator.storage.persist()` to reduce eviction risk.

## Reminders: how they really work

FIT JAX has no server, so it can't send Web Push. Reminders are checked every 30 seconds **while the app is open** (or recently backgrounded) and shown as system notifications through the service worker once permission is granted. iOS will not wake a closed web app on a timer without a push server. Water reminders are skipped once the day's goal is reached. The peptide log reminder only says "Time to log your peptide entry". It is independent of the general reminders switch, needs notification permission, and is stored with your data (included in JSON backups). To get reminders while the app is closed, add a push backend later (new `StorageAdapter` + a scheduled sender).

## Exercise demo videos

No URLs were invented. `scripts/find_videos.py` took IDs from live YouTube search results, and `scripts/verify_videos.py` re-verified each one: the YouTube oEmbed lookup returned 200, which means the video exists and the uploader allows embedding, and the `youtube-nocookie.com/embed/<id>` page loaded. That script generates `src/lib/videos.ts`. Verified on 2026-12-03 19:04 EST. Videos play in-app via privacy-enhanced YouTube embeds (`playsinline`). Any exercise without a video shows "Demo video not added yet" with a field to paste a YouTube/Vimeo link. Every video can be changed or removed.

Not linked to a video (activities, not lifts): **Run** (Day 2 finish, Day 3 option, Day 4 finish), **Pickleball** (Day 3), **Stretching** (Day 3 finish).

| Exercise key | Video | Channel | Title |
|---|---|---|---|
| Incline Treadmill Walk | [rMxxdKTlB18](https://www.youtube.com/watch?v=rMxxdKTlB18) | Ilium Films Fitness | High INCLINE Treadmill WALKING: Most Effective Method for Fat Loss / Burn More Fat & Build Strength! |
| Row Machine | [6_eLpWiNijE](https://www.youtube.com/watch?v=6_eLpWiNijE) | PureGym | How To Use The Rowing Machine |
| Ski Machine | [B0lIgT5PHc8](https://www.youtube.com/watch?v=B0lIgT5PHc8) | concept2usa | SkiErgTechnique / Learn How to Use the SkiErg / Concept2 |
| Barbell Hip Thrust | [pUdIL5x0fWg](https://www.youtube.com/watch?v=pUdIL5x0fWg) | Nuffield Health | Hip Thrust / Nuffield Health |
| Bulgarian Split Squat | [vgn7bSXkgkA](https://www.youtube.com/watch?v=vgn7bSXkgkA) | Denvyr | Tall Girl Nutritionist | How to do a Bulgarian Split Squat / Proper Setup |
| Leg Press | [K5n2vg3oZa4](https://www.youtube.com/watch?v=K5n2vg3oZa4) | Colossus Fitness | How to PROPERLY Leg Press (FIX YOUR FORM NOW) |
| Walking Lunges | [Pbmj6xPo-Hw](https://www.youtube.com/watch?v=Pbmj6xPo-Hw) | Buff Dudes Workouts | Walking Lunges Exercise Tutorial / Build Legendary Legs & Cardio |
| Leg Extension | [swZQC689o9U](https://www.youtube.com/watch?v=swZQC689o9U) | David Duncan | How to Use Leg Extension Machine for Best Results |
| Cable Glute Kickback | [l4zReIOfPCQ](https://www.youtube.com/watch?v=l4zReIOfPCQ) | Coach Jazz | How To Cable Kickback (Glute Kickback Form Tutorial) |
| Hip Abductor Machine | [OjI5OpV6IWA](https://www.youtube.com/watch?v=OjI5OpV6IWA) | Colossus Fitness | How to PROPERLY Use The Abductor Machine (STOP DOING THIS) |
| Hanging Knee Raise | [p9hhX_Sx5v0](https://www.youtube.com/watch?v=p9hhX_Sx5v0) | Signum Fitness & Nutrition | The Hanging Knee Raise / A Tutorial |
| Reverse Crunch | [TJO19eOmax0](https://www.youtube.com/watch?v=TJO19eOmax0) | PrayFit | Reverse Crunch |
| Dead Bug | [GbSC02oU3To](https://www.youtube.com/watch?v=GbSC02oU3To) | Hinge Health | How to Do a Dead Bug: A Guide from Physical Therapists |
| Lat Pulldown | [AOpi-p0cJkc](https://www.youtube.com/watch?v=AOpi-p0cJkc) | SilverSneakers | Beginner's Guide: Lat Pulldown |
| Neutral Grip Seated Cable Row | [qqZHnqzvbXs](https://www.youtube.com/watch?v=qqZHnqzvbXs) | Functional AF | How To: Seated Cable Row Neutral Grip |
| Single Arm Dumbbell Row | [dFzUjzfih7k](https://www.youtube.com/watch?v=dFzUjzfih7k) | Max Euceda | How to do the SINGLE ARM DUMBBELL ROW! / 2 Minute Tutorial |
| Rear Delt Fly | [EA7u4Q_8HQ0](https://www.youtube.com/watch?v=EA7u4Q_8HQ0) | BPI Sports | Dumbbell Rear Delt Flye - The Proper Lift - BPI Sports |
| Face Pull | [0Po47vvj9g4](https://www.youtube.com/watch?v=0Po47vvj9g4) | PureGym | How To Do Cable Face Pulls |
| Straight Arm Pulldown | [98W63pVdW38](https://www.youtube.com/watch?v=98W63pVdW38) | Fitness Lab | How To: Straight Arm Pull Down (Cable Machine) |
| Dumbbell Shoulder Press | [vlFGTI5JzjI](https://www.youtube.com/watch?v=vlFGTI5JzjI) | Colossus Fitness | How To PROPERLY Dumbbell Shoulder Press (LEARN FAST) |
| Dumbbell Lateral Raise | [pgrWjBfaFe8](https://www.youtube.com/watch?v=pgrWjBfaFe8) | Colossus Fitness | How to PROPERLY Dumbbell Lateral Raise For Bigger Shoulders (FIX THIS!) |
| Pallof Press | [otxypVv_0Es](https://www.youtube.com/watch?v=otxypVv_0Es) | Dr. Carl Baird | How To Perform The Pallof Press Exercise For Less Lower Back Pain |
| Cable Woodchopper | [pAplQXk3dkU](https://www.youtube.com/watch?v=pAplQXk3dkU) | ScottHermanFitness | How To: Oblique Twist "Wood Chopper" (LF CAble) |
| Side Plank | [NXr4Fw8q60o](https://www.youtube.com/watch?v=NXr4Fw8q60o) | Howcast | How to Do a Side Plank / Ab Workout |
| Hanging Leg Raise | [_jLskVdzS4o](https://www.youtube.com/watch?v=_jLskVdzS4o) | The Movement Collective  | Hanging leg raise tutorial |
| Cable Crunch | [3qjoXDTuyOE](https://www.youtube.com/watch?v=3qjoXDTuyOE) | Bodybuilding.com | Cable Crunch - Abs / Core Exercise - Bodybuilding.com |
| Russian Twist | [DJQGX2J4IVw](https://www.youtube.com/watch?v=DJQGX2J4IVw) | Leap Fitness | How to Do: RUSSIAN TWIST |
| Plank | [6LqqeBtFn9M](https://www.youtube.com/watch?v=6LqqeBtFn9M) | Get Exercise Confident | How to do the perfect PLANK: technique and common mistakes |
| Stomach Vacuum | [cub3xhJXsAA](https://www.youtube.com/watch?v=cub3xhJXsAA) | wikiHow | How to Do the Stomach Vacuum Exercise |
| Romanian Deadlift | [3VXmecChYYM](https://www.youtube.com/watch?v=3VXmecChYYM) | Max Euceda | How to do the ROMANIAN DEADLIFT! / 2 Minute Tutorial |
| Lying Hamstring Curl | [vl5nUdE9mWM](https://www.youtube.com/watch?v=vl5nUdE9mWM) | Physique Development | How to Lying Leg Curl / Proper Technique, Set Up, & Mistakes |
| Dumbbell Step Up | [7AtIjR-QqVA](https://www.youtube.com/watch?v=7AtIjR-QqVA) | Bodybuilding.com | Dumbbell Step Ups - Leg Exercise - Bodybuilding.com |
| Cable Hip Abduction | [pvnR8CDb4BU](https://www.youtube.com/watch?v=pvnR8CDb4BU) | LIVESTRONG | How to Do Cable Hip Abduction Exercise |
| Glute Bridge Pulses | [OUgsJ8-Vi0E](https://www.youtube.com/watch?v=OUgsJ8-Vi0E) | Airrosti Rehab Centers | How to Perform the Perfect Glute Bridge |
| Seated Calf Raise | [BxfKOyI8sUg](https://www.youtube.com/watch?v=BxfKOyI8sUg) | Hinge Health | How to Do a Seated Calf Raise: A Guide from Physical Therapists |
| Incline Dumbbell Press | [IP4oeKh1Sd4](https://www.youtube.com/watch?v=IP4oeKh1Sd4) | Max Euceda | How to do the INCLINE DUMBBELL BENCH PRESS! / 2 Minute Tutorial |
| Cable Chest Fly | [PRw7ieDBLl4](https://www.youtube.com/watch?v=PRw7ieDBLl4) | James Harrison | STANDING CABLE FLY |
| Cable Lateral Raise | [-CAGLnWUkWA](https://www.youtube.com/watch?v=-CAGLnWUkWA) | Jacob Garcia | How to Do Cable Lateral Raises (Start to Finish Guide) |
| Lean Away Lateral Raise | [qWif_7SOYpQ](https://www.youtube.com/watch?v=qWif_7SOYpQ) | Buff Dudes Workouts | How To Perform the Leaning Lateral Raise / Shoulders Exercise Tutorial |
| Rope Tricep Pushdown | [qHDrQglWgS4](https://www.youtube.com/watch?v=qHDrQglWgS4) | Buff Dudes Workouts | How to Perform Cable Rope Pushdown / Triceps Exercise Tutorial |
| Overhead Cable Tricep Extension | [GzmlxvSFE7A](https://www.youtube.com/watch?v=GzmlxvSFE7A) | Colossus Fitness | How to PROPERLY Overhead Cable Tricep Extension / Fix Your Tricep Extension Form NOW! |
| Dumbbell Bicep Curl | [XE_pHwbst04](https://www.youtube.com/watch?v=XE_pHwbst04) | Fit Father Project - Fitness For Busy Fathers | Bicep Curls — (DUMBBELL FORM & TECHNIQUE) |
| Plank Shoulder Taps | [gKA5LBy7WAI](https://www.youtube.com/watch?v=gKA5LBy7WAI) | Wellen | How To Properly Do a Plank with Shoulder Taps - Strength Exercises - Wellen |

These are third-party videos picked from search results. Watch them once and swap any you don't like (Workouts → Edit → Change).

## Project layout

```
src/app/              pages: / (calendar), /day, /workouts, /progress, /settings
src/components/       AppShell, DayView, tabs/*, BodyProgress, VideoDemo, ui kit, icons, logo
src/lib/storage.ts    StorageAdapter + LocalDeviceAdapter (localStorage + IndexedDB) + MemoryAdapter
src/lib/store.ts      in-memory store, useAppData(), update(), debounced persistence, cross-tab sync
src/lib/rotation.ts   workout rotation (rest days don't advance)
src/lib/completion.ts completion %, calendar colours, goals
src/lib/reminders.ts  reminder due logic (hydration stops at goal)
src/lib/backup.ts     JSON export/import
tests/                vitest unit tests
scripts/              icon generator, e2e, video finder/verifier
brand/                FIT JAX logo SVG (source for all icons)
```

## Privacy and security

- No accounts, analytics, trackers or third-party scripts. The only third-party content is YouTube/Vimeo iframes, which load only when you tap "Watch demo".
- Health data never leaves the device unless you export a backup yourself.
- `robots: noindex`. Security headers come from `vercel.json`.
