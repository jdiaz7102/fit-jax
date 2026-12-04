"use client";
import { useState } from "react";
import { flush, getState, replaceAll, update, useAppData } from "@/lib/store";
import { isDateKey, uid } from "@/lib/dates";
import { formatTime } from "@/lib/reminders";
import { blobToDataUrl, buildBackup, dataUrlToBlob, parseBackup } from "@/lib/backup";
import { createDefaultData } from "@/lib/defaults";
import { getAdapter } from "@/lib/storage";
import type { GoalKind, ReminderKind, Settings, Slot } from "@/lib/types";
import { Card, NumberField, PageHeader, Toggle } from "@/components/ui";
import { TrashIcon } from "@/components/Icons";
import { LogoMark, Wordmark } from "@/components/Logo";
import { asset } from "@/lib/paths";

export default function SettingsPage() {
  const data = useAppData()!;
  const s = data.settings;
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => update((d) => void (d.settings[k] = v));

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" sub="Everything here is saved on this device." />

      <Card title="Appearance">
        <div className="flex gap-1 rounded-full bg-card-2 p-1" role="radiogroup" aria-label="Theme">
          {(["dark", "light"] as const).map((t) => (
            <button key={t} role="radio" aria-checked={s.theme === t} data-testid={`theme-${t}`} onClick={() => set("theme", t)} className={`flex-1 rounded-full py-2 text-sm font-semibold capitalize ${s.theme === t ? "bg-accent text-on-accent" : "text-muted"}`}>
              {t} mode
            </button>
          ))}
        </div>
        <Toggle label="Week starts on Monday" checked={s.weekStartsOn === 1} onChange={(v) => set("weekStartsOn", v ? 1 : 0)} />
      </Card>

      <Card title="Goals">
        <div className="grid grid-cols-2 gap-3">
          <Num label="Water goal (oz)" value={s.waterGoalOz} onChange={(v) => set("waterGoalOz", v)} testId="set-water-goal" />
          <Num label="Serving size (oz)" value={s.servingOz} onChange={(v) => set("servingOz", v)} />
          <Num label="Start weight (lb)" value={s.startWeightLb} onChange={(v) => set("startWeightLb", v)} />
          <Num label="Goal weight (lb)" value={s.goalWeightLb} onChange={(v) => set("goalWeightLb", v)} />
          <Num label="Protein min (g)" value={s.proteinGoalMinG} onChange={(v) => set("proteinGoalMinG", v)} />
          <Num label="Protein max (g)" value={s.proteinGoalMaxG} onChange={(v) => set("proteinGoalMaxG", v)} />
          <Num label="Steps goal" value={s.stepsGoal} onChange={(v) => set("stepsGoal", v)} />
          <Num label="Sleep goal (h)" value={s.sleepMinH} onChange={(v) => set("sleepMinH", v)} />
        </div>
        <p className="mt-2 text-xs text-muted">A new water goal applies to today and future days; past days keep the goal they had.</p>
      </Card>

      <DailyLifeSettings />
      <Notifications />
      <ReminderEditor kind="hydration" title="Hydration reminders" />
      <ReminderEditor kind="meal" title="Meal reminders" />
      <ReminderEditor kind="supplement" title="Supplement reminders" />
      <HabitsEditor />
      <GoalsEditor />
      <SupplementsEditor />

      <Card title="Workouts & exercises">
        <p className="text-sm text-muted">Edit workout days, exercises, sets, reps, priority lifts and demo videos on the Workouts tab (tap Edit).</p>
        <a href={asset("/workouts/")} className="btn btn-ghost mt-2 w-full">
          Open workout editor
        </a>
      </Card>

      <Backup />
      <InstallHelp />

      <Card>
        <div className="flex items-center gap-3">
          <LogoMark size={44} />
          <div>
            <Wordmark />
            <p className="text-xs text-muted">Everything fitness. One place. · v0.1 · local-first</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function Num({ label, value, onChange, testId }: { label: string; value: number; onChange: (v: number) => void; testId?: string }) {
  return (
    <label className="text-xs text-muted">
      {label}
      <NumberField className="mt-1" testId={testId} value={value} onChange={(v) => v != null && v > 0 && onChange(v)} />
    </label>
  );
}

function Notifications() {
  const data = useAppData()!;
  const s = data.settings;
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [perm, setPerm] = useState<string>(supported ? Notification.permission : "unsupported");
  const standalone = typeof window !== "undefined" && (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

  const enable = async (v: boolean) => {
    if (v && supported && Notification.permission !== "granted") {
      const p = await Notification.requestPermission();
      setPerm(p);
      if (p !== "granted") return;
    }
    update((d) => void (d.settings.notificationsEnabled = v));
  };
  const test = async () => {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification("FIT JAX", { body: "Notifications are working 💧", icon: asset("/icons/icon-192.png") });
    else new Notification("FIT JAX", { body: "Notifications are working 💧", icon: asset("/icons/icon-192.png") });
  };

  return (
    <Card title="Notifications">
      <div id="notifications" />
      <Toggle label="Reminders on" checked={s.notificationsEnabled} onChange={enable} testId="notif-toggle" />
      <Toggle label="Hydration" checked={s.hydrationRemindersEnabled} onChange={(v) => update((d) => void (d.settings.hydrationRemindersEnabled = v))} />
      <Toggle label="Meals" checked={s.mealRemindersEnabled} onChange={(v) => update((d) => void (d.settings.mealRemindersEnabled = v))} />
      <Toggle label="Supplements" checked={s.supplementRemindersEnabled} onChange={(v) => update((d) => void (d.settings.supplementRemindersEnabled = v))} />
      <p className="mt-2 text-xs text-muted">
        Permission: <b>{perm}</b>
        {!standalone && " · On iPhone, add FIT JAX to your Home Screen first (iOS 16.4+), then turn reminders on from the installed app."}
      </p>
      <p className="mt-1 text-xs text-muted">
        Because FIT JAX keeps everything on your phone (no server), reminders fire while the app is open or recently in the background. iOS can&apos;t wake a closed web app on a timer without a push server. Water reminders stop automatically once you hit your goal. The optional peptide log reminder (set in the Peptide Log tab) only says “Time to log your peptide entry.”
      </p>
      {perm === "granted" && (
        <button className="btn btn-ghost mt-2 w-full text-sm" onClick={test}>
          Send a test notification
        </button>
      )}
    </Card>
  );
}

function ReminderEditor({ kind, title }: { kind: ReminderKind; title: string }) {
  const data = useAppData()!;
  const list = data.reminders.filter((r) => r.kind === kind).sort((a, b) => a.time.localeCompare(b.time));
  const [t, setT] = useState("12:00");
  return (
    <Card title={title}>
      <ul className="space-y-2">
        {list.map((r) => (
          <li key={r.id} className="flex items-center gap-2">
            <input
              type="checkbox"
              aria-label={`Enable ${r.label} at ${formatTime(r.time)}`}
              checked={r.enabled}
              onChange={(e) => update((d) => void (d.reminders.find((x) => x.id === r.id)!.enabled = e.target.checked))}
              className="h-5 w-5 accent-[var(--accent)]"
            />
            <input type="time" className="field !w-32 !py-1.5" value={r.time} onChange={(e) => e.target.value && update((d) => void (d.reminders.find((x) => x.id === r.id)!.time = e.target.value))} aria-label="Time" />
            <input className="field !py-1.5 text-sm" value={r.label} onChange={(e) => update((d) => void (d.reminders.find((x) => x.id === r.id)!.label = e.target.value))} aria-label="Label" />
            <button aria-label="Delete reminder" className="text-muted" onClick={() => update((d) => void (d.reminders = d.reminders.filter((x) => x.id !== r.id)))}>
              <TrashIcon size={16} />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input type="time" className="field !w-32" value={t} onChange={(e) => setT(e.target.value)} aria-label="New reminder time" />
        <button
          className="btn btn-ghost flex-1 text-sm"
          onClick={() =>
            update(
              (d) =>
                void d.reminders.push({
                  id: uid(),
                  kind,
                  time: t,
                  enabled: true,
                  label: kind === "hydration" ? "Water break" : kind === "meal" ? "Meal: protein, carbs, fats" : "Supplements",
                }),
            )
          }
        >
          + Add reminder
        </button>
      </div>
    </Card>
  );
}

function HabitsEditor() {
  const data = useAppData()!;
  const [label, setLabel] = useState("");
  return (
    <Card title="Daily habits (morning routine)">
      <ul className="space-y-2">
        {data.morningHabits.map((h) => (
          <li key={h.id} className="flex items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" aria-label={`Show ${h.label}`} checked={h.active} onChange={(e) => update((d) => void (d.morningHabits.find((x) => x.id === h.id)!.active = e.target.checked))} />
            <input className="field !py-1.5" value={h.label} onChange={(e) => update((d) => void (d.morningHabits.find((x) => x.id === h.id)!.label = e.target.value))} aria-label="Habit name" />
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input className="field" placeholder="New habit" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button
          className="btn btn-ghost shrink-0"
          onClick={() => {
            if (!label.trim()) return;
            update((d) => void d.morningHabits.push({ id: uid(), label: label.trim().slice(0, 60), active: true }));
            setLabel("");
          }}
        >
          Add
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">Unchecking hides a habit without deleting its history.</p>
    </Card>
  );
}

function GoalsEditor() {
  const data = useAppData()!;
  const [label, setLabel] = useState("");
  return (
    <Card title="Daily goals">
      <ul className="space-y-2">
        {data.goalDefs.map((g) => (
          <li key={g.id} className="flex items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" aria-label={`Track ${g.label}`} checked={g.active} onChange={(e) => update((d) => void (d.goalDefs.find((x) => x.id === g.id)!.active = e.target.checked))} />
            <input className="field !py-1.5" value={g.label} onChange={(e) => update((d) => void (d.goalDefs.find((x) => x.id === g.id)!.label = e.target.value))} aria-label="Goal name" />
            <span className="text-[10px] uppercase text-muted">{g.kind === "custom" ? "manual" : "auto"}</span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input className="field" placeholder="New goal (manual checkbox)" value={label} onChange={(e) => setLabel(e.target.value)} />
        <button
          className="btn btn-ghost shrink-0"
          onClick={() => {
            if (!label.trim()) return;
            update((d) => void d.goalDefs.push({ id: uid(), label: label.trim().slice(0, 60), kind: "custom" as GoalKind, active: true }));
            setLabel("");
          }}
        >
          Add
        </button>
      </div>
    </Card>
  );
}

function SupplementsEditor() {
  const data = useAppData()!;
  return (
    <Card title="Supplements">
      <ul className="space-y-2">
        {data.supplements.map((s) => (
          <li key={s.id} className="flex items-center gap-2">
            <input type="checkbox" className="h-5 w-5 accent-[var(--accent)]" aria-label={`Active ${s.name}`} checked={s.active} onChange={(e) => update((d) => void (d.supplements.find((x) => x.id === s.id)!.active = e.target.checked))} />
            <input className="field !py-1.5" value={s.name} onChange={(e) => update((d) => void (d.supplements.find((x) => x.id === s.id)!.name = e.target.value))} aria-label="Supplement name" />
            <select className="field !w-auto !py-1.5 !px-2 text-sm" value={s.slot} onChange={(e) => update((d) => void (d.supplements.find((x) => x.id === s.id)!.slot = e.target.value as Slot))} aria-label="Time of day">
              <option value="morning">AM</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">PM</option>
            </select>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Add new supplements from any day&apos;s Supplements tab. Unchecking archives one and keeps its history.</p>
    </Card>
  );
}

function Backup() {
  const data = useAppData()!;
  const [msg, setMsg] = useState("");
  const [withPhotos, setWithPhotos] = useState(true);
  const [includePrivate, setIncludePrivate] = useState(false);

  const exportJson = async () => {
    flush();
    let photos: Record<string, string> | undefined;
    if (withPhotos || includePrivate) {
      photos = {};
      if (withPhotos) {
        for (const p of data.photos) {
          const b = await getAdapter().getPhoto(p.id);
          if (b) photos[p.id] = await blobToDataUrl(b);
        }
      }
      if (includePrivate && data.goalPhotoId) {
        const b = await getAdapter().getPhoto(data.goalPhotoId);
        if (b) photos[data.goalPhotoId] = await blobToDataUrl(b);
      }
    }
    const blob = new Blob([JSON.stringify(buildBackup(data, photos, { includePrivate }))], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `fitjax-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    setMsg("Backup downloaded. Keep it somewhere private: it contains your health data.");
  };

  const importJson = async (file: File) => {
    try {
      const current = getState();
      const { data: next, photos } = parseBackup(await file.text(), current);
      if (!confirm("Replace ALL data on this device with this backup?")) return;
      for (const [id, url] of Object.entries(photos)) await getAdapter().putPhoto(id, await dataUrlToBlob(url));
      // Keep an existing goal photo if this file didn't include one.
      if (current?.goalPhotoId && !photos[current.goalPhotoId] && !next.goalPhotoId) {
        const kept = await getAdapter().getPhoto(current.goalPhotoId);
        if (kept) next.goalPhotoId = current.goalPhotoId;
      }
      replaceAll(next);
      setMsg(`Restored backup (${Object.keys(next.days).length} days, ${Object.keys(photos).length} photos).`);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Import failed.");
    }
  };

  return (
    <Card title="Backup & restore">
      <div id="backup" className="scroll-mt-20" />
      <p className="text-sm text-muted">
        Your data lives only in this browser on this device. Export a backup regularly; clearing Safari website data or deleting the Home Screen app can erase it.
      </p>
      <Toggle label="Include progress photos" checked={withPhotos} onChange={setWithPhotos} />
      <Toggle
        label="Include private items"
        checked={includePrivate}
        onChange={setIncludePrivate}
        testId="include-private"
      />
      <p className="text-xs text-muted">Off by default. Private Daily Life items (Self image) and your goal photo stay out of the file unless you turn this on for a full restore backup.</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button className="btn btn-primary" onClick={exportJson} data-testid="export-json">
          Export JSON
        </button>
        <label className="btn btn-ghost cursor-pointer">
          Import JSON
          <input type="file" accept="application/json,.json" className="sr-only" data-testid="import-json" onChange={(e) => e.target.files?.[0] && importJson(e.target.files[0])} />
        </label>
      </div>
      {msg && (
        <p className="mt-2 text-sm text-accent-ink" data-testid="backup-msg">
          {msg}
        </p>
      )}
      <button
        className="btn btn-danger mt-4 w-full text-sm"
        onClick={async () => {
          if (!confirm("Erase ALL FIT JAX data on this device? Export a backup first.")) return;
          if (!confirm("Really erase everything? This can't be undone.")) return;
          await getAdapter().clearAll();
          replaceAll(createDefaultData());
          setMsg("All data erased.");
        }}
      >
        Erase all data on this device
      </button>
    </Card>
  );
}

function InstallHelp() {
  return (
    <Card title="Install on iPhone">
      <ol className="list-decimal space-y-1 pl-5 text-sm text-muted">
        <li>Open FIT JAX in <b>Safari</b>.</li>
        <li>Tap the <b>Share</b> button, then <b>Add to Home Screen</b>.</li>
        <li>Make sure <b>Open as Web App</b> is on, then tap <b>Add</b>.</li>
        <li>Open FIT JAX from the Home Screen icon. It runs full-screen and works offline.</li>
      </ol>
      <p className="mt-2 text-xs text-muted">The Home Screen app keeps its own storage, separate from Safari tabs. Log from the installed app, or move data with Export/Import.</p>
    </Card>
  );
}

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function DailyLifeSettings() {
  const data = useAppData()!;
  const s = data.settings;
  return (
    <Card title="Daily Life">
      <p className="mb-1 text-xs text-muted">Items on your home checklist. Turned-off items are hidden but their history is kept.</p>
      <div className="divide-y divide-line">
        {data.lifeItems.map((it) => (
          <Toggle key={it.id} label={it.label} checked={it.active} testId={`life-active-${it.id}`} onChange={(v) => update((d) => void (d.lifeItems.find((x) => x.id === it.id)!.active = v))} />
        ))}
      </div>
      <h3 className="mt-4 text-sm font-semibold">90 Day Reset</h3>
      <label className="mt-1 flex items-center justify-between gap-3 text-sm">
        Day 1 (start date)
        <input
          type="date"
          className="field !w-44 !py-1.5"
          value={s.resetStart}
          data-testid="reset-start"
          onChange={(e) => isDateKey(e.target.value) && update((d) => void (d.settings.resetStart = e.target.value))}
        />
      </label>
      <h3 className="mt-4 text-sm font-semibold">Running</h3>
      <p className="text-xs text-muted">Run days (they count toward that day&apos;s checklist).</p>
      <div className="mt-2 grid grid-cols-7 gap-1" role="group" aria-label="Run days">
        {DAY_SHORT.map((n, i) => {
          const on = s.runDays.includes(i);
          return (
            <button
              key={n}
              aria-pressed={on}
              data-testid={`run-day-${i}`}
              onClick={() => update((d) => void (d.settings.runDays = on ? d.settings.runDays.filter((x) => x !== i) : [...d.settings.runDays, i].sort()))}
              className={`min-h-12 rounded-xl border text-xs font-semibold ${on ? "border-accent bg-accent text-on-accent" : "border-line bg-card-2 text-muted"}`}
            >
              {n}
            </button>
          );
        })}
      </div>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm">
        Runs per week (minimum)
        <select className="field !w-24 !py-1.5" value={s.runWeeklyMin} data-testid="run-min" onChange={(e) => update((d) => void (d.settings.runWeeklyMin = Number(e.target.value)))}>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <h3 className="mt-4 text-sm font-semibold">Laser facial (monthly)</h3>
      <label className="mt-1 flex items-center justify-between gap-3 text-sm">
        Day of the month
        <select className="field !w-24 !py-1.5" value={s.laserDay} data-testid="laser-day" onChange={(e) => update((d) => void (d.settings.laserDay = Number(e.target.value)))}>
          {Array.from({ length: 28 }, (_, i) => (
            <option key={i + 1}>{i + 1}</option>
          ))}
        </select>
      </label>
      <Toggle label="Remind me while the app is open" checked={s.laserReminderEnabled} testId="laser-reminder" onChange={(v) => update((d) => void (d.settings.laserReminderEnabled = v))} />
      {s.laserReminderEnabled && (
        <label className="flex items-center justify-between gap-3 text-sm">
          Reminder time
          <input type="time" className="field !w-36 !py-1.5" value={s.laserReminderTime} onChange={(e) => e.target.value && update((d) => void (d.settings.laserReminderTime = e.target.value))} />
        </label>
      )}
    </Card>
  );
}
