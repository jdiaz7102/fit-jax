"use client";
import { useMemo, useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { goalProgress, latestWeight, monthlySummaries, weeklySummaries, weightSeries } from "@/lib/body";
import { shortDate, todayKey, uid, weekStart } from "@/lib/dates";
import { compressImage, PHOTO_ACCEPT, usePhotoUrl } from "@/lib/photos";
import { getAdapter } from "@/lib/storage";
import type { AppData, Measurements, PhotoAngle, PhotoMeta } from "@/lib/types";
import { bodyFatDone, isWeighInDay, measurementsEditable, weighInDayName, weightDone, WEEKDAYS } from "@/lib/weighin";
import { Card, CheckBox, NumberField, ProgressBar } from "./ui";
import { LockIcon, TrashIcon } from "./Icons";

const ANGLES: PhotoAngle[] = ["front", "side", "back"];

const MEAS: { key: keyof Omit<Measurements, "custom">; label: string }[] = [
  { key: "waist", label: "Waist" },
  { key: "hips", label: "Hips" },
  { key: "chest", label: "Chest" },
  { key: "arm", label: "Arms" },
  { key: "thigh", label: "Thighs" },
  { key: "neck", label: "Neck" },
  { key: "shoulders", label: "Shoulders" },
  { key: "calf", label: "Calves" },
];
const EMPTY: Measurements = { waist: null, hips: null, thigh: null, arm: null };

/**
 * Body Progress: (1) Morning Weighing (weekly), (2) Measurements, (3) Weight History.
 * Progress photos live on the Progress page (see ProgressPhotos).
 */
export default function BodyProgress({ date }: { date: string }) {
  return (
    <div className="space-y-4">
      <MorningWeighing date={date} />
      <MeasurementsCard date={date} />
      <WeightHistory />
    </div>
  );
}

function WeekdayPicker({ testId }: { testId?: string }) {
  const data = useAppData()!;
  return (
    <select
      className="field !w-auto !py-1.5 text-sm"
      aria-label="Weigh-in day"
      data-testid={testId}
      value={data.settings.weighInWeekday}
      onChange={(e) => update((d) => void (d.settings.weighInWeekday = Number(e.target.value)))}
    >
      {WEEKDAYS.map((w, i) => (
        <option key={w} value={i}>
          {w}
        </option>
      ))}
    </select>
  );
}

function MorningWeighing({ date }: { date: string }) {
  const data = useAppData()!;
  const s = data.settings;
  const day = data.days[date];
  const active = isWeighInDay(data, date);
  const current = latestWeight(data, date);
  const gp = goalProgress(s.startWeightLb, s.goalWeightLb, current);
  const wDone = weightDone(data, day, date);
  const bfDone = bodyFatDone(data, day, date);
  const setNum = (field: "weights" | "bodyFat", v: number | null) =>
    update((d) => {
      if (v == null || !(v > 0)) delete d[field][date];
      else d[field][date] = v;
    });

  return (
    <Card title="Morning Weighing" action={<WeekdayPicker testId="weighin-day-body" />}>
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Start" value={`${s.startWeightLb}`} />
        <Stat label="Current" value={current != null ? `${current}` : "—"} accent testId="current-weight" />
        <Stat label="Goal" value={`${s.goalWeightLb}`} />
      </div>
      <div className="mt-3">
        <ProgressBar value={gp.pct} max={100} label="Progress to goal weight" />
        <p className="mt-1.5 flex justify-between text-xs text-muted">
          <span>{gp.lost > 0 ? `${gp.lost} lb down` : "Let's go"}</span>
          <span>{current != null ? `${Math.max(0, gp.toGo)} lb to goal · ${gp.pct}%` : "Log a weigh-in"}</span>
        </p>
      </div>
      {!active && (
        <p className="mt-3 rounded-xl bg-card-2 p-2 text-xs text-muted" data-testid="weighin-note">
          Weigh-in day: {weighInDayName(data)}
        </p>
      )}
      <fieldset disabled={!active} className={`mt-3 space-y-2 ${active ? "" : "opacity-50"}`} data-testid="weighin-fields" data-active={active}>
        {[
          { key: "weights" as const, label: "Morning weigh-in", unit: "lb", done: wDone, flag: "weighInDone" as const, testId: "body-weight" },
          { key: "bodyFat" as const, label: "Body Fat", unit: "%", done: bfDone, flag: "bodyFatDone" as const, testId: "body-fat" },
        ].map((r) => (
          <label key={r.key} className={`flex items-center gap-3 rounded-2xl border px-3 py-2.5 ${r.done ? "border-accent/50 bg-accent/10" : "border-line bg-card-2"}`}>
            <input type="checkbox" className="peer sr-only" checked={r.done} data-testid={`${r.testId}-check`} onChange={(e) => updateDay(date, (d) => void (d[r.flag] = e.target.checked))} />
            <CheckBox checked={r.done} />
            <span className="flex-1 font-medium">{r.label}</span>
            <span className="w-24" onClick={(e) => e.preventDefault()}>
              <NumberField
                testId={`${r.testId}-input`}
                label={`${r.label} (${r.unit})`}
                placeholder={r.unit}
                value={data[r.key][date] ?? null}
                onChange={(v) => setNum(r.key, v)}
                className="!py-1.5 text-right"
              />
            </span>
          </label>
        ))}
      </fieldset>
    </Card>
  );
}

function lastTwo(data: AppData, upTo: string, get: (m: Measurements) => number | null | undefined) {
  const vals = Object.keys(data.measurements)
    .filter((d) => d <= upTo)
    .sort()
    .map((d) => ({ d, v: get(data.measurements[d]) }))
    .filter((x): x is { d: string; v: number } => typeof x.v === "number");
  return { last: vals[vals.length - 1], prev: vals[vals.length - 2] };
}

function MeasurementsCard({ date }: { date: string }) {
  const data = useAppData()!;
  const s = data.settings;
  const editable = measurementsEditable(data, date);
  const meas = data.measurements[date] ?? EMPTY;
  const [newField, setNewField] = useState("");
  const setVal = (k: string, v: number | null, custom = false) =>
    update((d) => {
      const m: Measurements = { ...(d.measurements[date] ?? EMPTY) };
      if (custom) m.custom = { ...(m.custom ?? {}), [k]: v };
      else (m as unknown as Record<string, number | null>)[k] = v;
      const any = MEAS.some((x) => m[x.key] != null) || Object.values(m.custom ?? {}).some((x) => x != null);
      if (any) d.measurements[date] = m;
      else delete d.measurements[date];
    });
  const rows = [
    ...MEAS.map((x) => ({ id: x.key as string, label: x.label, custom: false, value: meas[x.key] ?? null, get: (m: Measurements) => m[x.key] })),
    ...s.customMeasurements.map((c) => ({ id: c, label: c, custom: true, value: meas.custom?.[c] ?? null, get: (m: Measurements) => m.custom?.[c] })),
  ];
  return (
    <Card
      title="Measurements"
      action={
        <div className="flex gap-1 rounded-full bg-card-2 p-1 text-xs" role="radiogroup" aria-label="Measurement frequency">
          {(["daily", "weekly"] as const).map((m) => (
            <button key={m} role="radio" aria-checked={s.measurementMode === m} data-testid={`meas-mode-${m}`} onClick={() => update((d) => void (d.settings.measurementMode = m))} className={`rounded-full px-3 py-1 font-semibold ${s.measurementMode === m ? "bg-accent text-on-accent" : "text-muted"}`}>
              {m === "daily" ? "Daily" : "Weekly"}
            </button>
          ))}
        </div>
      }
    >
      <p className="mb-2 text-xs text-muted">inches · {shortDate(date)}{!editable ? ` · Weigh-in day: ${weighInDayName(data)}` : ""}</p>
      <div className="grid grid-cols-2 gap-2">
        {rows.map((r) => {
          const { last, prev } = lastTwo(data, date, r.get);
          const change = last && prev ? +(last.v - prev.v).toFixed(2) : null;
          return (
            <label key={r.id} className="text-xs text-muted">
              {r.label}
              <NumberField testId={`meas-${r.id}`} className="mt-1" value={r.value} placeholder="in" onChange={(v) => setVal(r.id, v, r.custom)} disabled={!editable} />
              <span className="mt-0.5 block text-[11px]">
                {last ? `Last ${last.v}" (${shortDate(last.d)})` : "No entry yet"}
                {change != null && <span className={change <= 0 ? "text-accent-ink" : "text-hot"}> · {change > 0 ? "+" : ""}{change}</span>}
              </span>
            </label>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <input className="field" placeholder="Add a custom measurement" value={newField} onChange={(e) => setNewField(e.target.value)} />
        <button
          className="btn btn-ghost shrink-0"
          onClick={() => {
            const n = newField.trim().slice(0, 24);
            if (n && !s.customMeasurements.includes(n) && !MEAS.some((m) => m.label.toLowerCase() === n.toLowerCase())) update((d) => void d.settings.customMeasurements.push(n));
            setNewField("");
          }}
        >
          Add
        </button>
      </div>
    </Card>
  );
}

function WeightHistory() {
  const data = useAppData()!;
  const series = weightSeries(data).slice().reverse();
  return (
    <Card title="Weight History">
      <WeightChart />
      <BodyFatChart />
      <ul className="mt-3 max-h-64 divide-y divide-line overflow-y-auto text-sm" data-testid="weight-log">
        {series.length ? (
          series.map((p) => (
            <li key={p.date} className="flex justify-between py-1.5">
              <span className="text-muted">{shortDate(p.date)}</span>
              <span>
                {p.lb} lb{data.bodyFat[p.date] ? <span className="text-muted"> · {data.bodyFat[p.date]}%</span> : null}
              </span>
            </li>
          ))
        ) : (
          <li className="py-1.5 text-muted">No weigh-ins yet.</li>
        )}
      </ul>
      <Summaries />
    </Card>
  );
}

function BodyFatChart() {
  const data = useAppData()!;
  const pts = Object.entries(data.bodyFat)
    .filter(([, v]) => v > 0)
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-52);
  if (pts.length < 2) return null;
  const W = 340, H = 70, P = 26;
  const vs = pts.map(([, v]) => v);
  const min = Math.floor(Math.min(...vs) - 1), max = Math.ceil(Math.max(...vs) + 1);
  const x = (i: number) => P + (i * (W - P - 8)) / (pts.length - 1);
  const y = (v: number) => 6 + ((max - v) * (H - 16)) / (max - min || 1);
  const d = pts.map(([, v], i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Body fat history graph" data-testid="bodyfat-chart">
      <text x={2} y={12} fontSize="10" fill="var(--muted)">BF %</text>
      <path d={d} fill="none" stroke="var(--hot)" strokeWidth="2" strokeLinejoin="round" />
      {pts.map(([k, v], i) => (
        <circle key={k} cx={x(i)} cy={y(v)} r="2.5" fill="var(--hot)" />
      ))}
    </svg>
  );
}

function Stat({ label, value, accent, testId }: { label: string; value: string; accent?: boolean; testId?: string }) {
  return (
    <div>
      <p className="text-[11px] uppercase tracking-widest text-muted">{label}</p>
      <p className={`font-display text-3xl font-extrabold ${accent ? "text-accent-ink" : ""}`} data-testid={testId}>
        {value}
      </p>
      <p className="text-[10px] text-muted">lb</p>
    </div>
  );
}

function WeightChart() {
  const data = useAppData()!;
  const series = weightSeries(data).slice(-90);
  const goal = data.settings.goalWeightLb;
  if (series.length < 2) return <p className="text-sm text-muted">Log at least two weigh-ins to see your graph.</p>;
  const W = 340,
    H = 160,
    P = 26;
  const ys = [...series.map((p) => p.lb), goal];
  const min = Math.floor(Math.min(...ys) - 2),
    max = Math.ceil(Math.max(...ys) + 2);
  const x = (i: number) => P + (i * (W - P - 8)) / (series.length - 1);
  const y = (v: number) => 8 + ((max - v) * (H - 8 - 20)) / (max - min || 1);
  const path = series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.lb).toFixed(1)}`).join(" ");
  const area = `${path} L${x(series.length - 1)},${H - 20} L${x(0)},${H - 20} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Weight history graph" data-testid="weight-chart">
      <defs>
        <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--accent-strong)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--accent-strong)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[max, Math.round((max + min) / 2), min].map((v) => (
        <g key={v}>
          <line x1={P} x2={W - 4} y1={y(v)} y2={y(v)} stroke="var(--line)" strokeDasharray="3 4" />
          <text x={2} y={y(v) + 4} fontSize="10" fill="var(--muted)">
            {v}
          </text>
        </g>
      ))}
      <line x1={P} x2={W - 4} y1={y(goal)} y2={y(goal)} stroke="var(--hot)" strokeDasharray="5 4" />
      <text x={W - 6} y={y(goal) - 4} fontSize="10" textAnchor="end" fill="var(--hot)">
        goal {goal}
      </text>
      <path d={area} fill="url(#wg)" />
      <path d={path} fill="none" stroke="var(--accent-strong)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {series.map((p, i) => (
        <circle key={p.date} cx={x(i)} cy={y(p.lb)} r="2.5" fill="var(--accent-strong)" />
      ))}
      <text x={P} y={H - 4} fontSize="10" fill="var(--muted)">
        {shortDate(series[0].date)}
      </text>
      <text x={W - 4} y={H - 4} fontSize="10" textAnchor="end" fill="var(--muted)">
        {shortDate(series[series.length - 1].date)}
      </text>
    </svg>
  );
}

function PhotoThumb({ meta, onDelete }: { meta?: PhotoMeta; onDelete?: () => void }) {
  const url = usePhotoUrl(meta?.id);
  if (!meta) return null;
  return (
    <div className="relative h-full w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt={`${meta.angle} progress photo ${meta.date}`} className="h-full w-full object-cover" /> : <div className="h-full w-full animate-pulse bg-card-2" />}
      {onDelete && (
        <button
          aria-label="Delete photo"
          onClick={(e) => {
            e.preventDefault();
            onDelete();
          }}
          className="absolute right-1 top-1 rounded-full bg-black/60 p-1.5 text-white"
        >
          <TrashIcon size={14} />
        </button>
      )}
    </div>
  );
}

/** Weekly progress photos + side-by-side compare (shown on the Progress page). */
export function ProgressPhotos({ date }: { date: string }) {
  const data = useAppData()!;
  const week = weekStart(date);
  const [busy, setBusy] = useState(false);
  const weeks = useMemo(() => [...new Set(data.photos.map((p) => p.date))].sort().reverse(), [data.photos]);
  const [angle, setAngle] = useState<PhotoAngle>("front");
  const [a, setA] = useState<string>("");
  const [b, setB] = useState<string>("");
  const left = a || weeks[weeks.length - 1] || "";
  const right = b || weeks[0] || "";
  const find = (wk: string, ang: PhotoAngle) => data.photos.find((p) => p.date === wk && p.angle === ang);

  const upload = async (ang: PhotoAngle, file: File) => {
    setBusy(true);
    try {
      const blob = await compressImage(file);
      const id = uid();
      await getAdapter().putPhoto(id, blob);
      const old = find(week, ang);
      if (old) await getAdapter().deletePhoto(old.id);
      update((d) => {
        d.photos = d.photos.filter((p) => !(p.date === week && p.angle === ang));
        d.photos.push({ id, date: week, angle: ang, mime: blob.type || "image/jpeg", createdAt: new Date().toISOString() });
      });
    } finally {
      setBusy(false);
    }
  };
  const remove = async (p: PhotoMeta) => {
    if (!confirm("Delete this photo from this device?")) return;
    await getAdapter().deletePhoto(p.id);
    update((d) => void (d.photos = d.photos.filter((x) => x.id !== p.id)));
  };

  return (
    <>
      <Card title="Weekly progress photos" action={<span className="text-xs text-muted">Week of {shortDate(week)}</span>}>
        <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
          <LockIcon size={14} /> Photos stay on this device only (never uploaded).
        </p>
        <div className="grid grid-cols-3 gap-2">
          {ANGLES.map((ang) => {
            const p = find(week, ang);
            return (
              <label key={ang} className="relative block aspect-[3/4] cursor-pointer overflow-hidden rounded-2xl border border-dashed border-line bg-card-2" data-testid={`photo-${ang}`}>
                {p ? (
                  <PhotoThumb meta={p} onDelete={() => remove(p)} />
                ) : (
                  <span className="grid h-full place-items-center text-center text-xs text-muted">
                    <span>
                      <span className="block text-2xl">＋</span>
                      {ang}
                    </span>
                  </span>
                )}
                <span className="absolute bottom-1 left-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase text-white">{ang}</span>
                <input
                  type="file"
                  accept={PHOTO_ACCEPT}
                  className="sr-only"
                  disabled={busy}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(ang, f);
                    e.target.value = "";
                  }}
                />
              </label>
            );
          })}
        </div>
      </Card>

      <Card title="Compare">
        {weeks.length < 1 ? (
          <p className="text-sm text-muted">Add photos over a few weeks to compare them side by side.</p>
        ) : (
          <>
            <div className="mb-3 flex gap-1 rounded-full bg-card-2 p-1">
              {ANGLES.map((x) => (
                <button key={x} onClick={() => setAngle(x)} className={`flex-1 rounded-full py-1.5 text-sm font-semibold capitalize ${angle === x ? "bg-accent text-on-accent" : "text-muted"}`}>
                  {x}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                [left, setA],
                [right, setB],
              ].map(([wk, setter], i) => (
                <div key={i}>
                  <select className="field mb-2 !py-1.5 text-sm" value={wk as string} onChange={(e) => (setter as (v: string) => void)(e.target.value)} aria-label={i ? "After week" : "Before week"}>
                    {weeks.map((w) => (
                      <option key={w} value={w}>
                        {shortDate(w)}
                      </option>
                    ))}
                  </select>
                  <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-card-2">
                    {find(wk as string, angle) ? <PhotoThumb meta={find(wk as string, angle)} /> : <p className="grid h-full place-items-center text-xs text-muted">No {angle} photo</p>}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </>
  );
}

function Summaries() {
  const data = useAppData()!;
  const [mode, setMode] = useState<"week" | "month">("week");
  const today = todayKey();
  const rows = mode === "week" ? weeklySummaries(data, 8, today) : monthlySummaries(data, 6, today);
  return (
    <div className="mt-4">
      <div className="mb-1 flex items-center justify-between">
        <span className="font-display text-sm font-bold uppercase tracking-wider">Summaries</span>
        <div className="flex gap-1 rounded-full bg-card-2 p-1 text-xs">
          {(["week", "month"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1 font-semibold ${mode === m ? "bg-accent text-on-accent" : "text-muted"}`}>
              {m === "week" ? "Weekly" : "Monthly"}
            </button>
          ))}
        </div>
      </div>
      <ul className="divide-y divide-line text-sm" data-testid="summaries">
        {rows.map((r) => (
          <li key={r.key} className="py-2">
            <div className="flex items-center justify-between">
              <span className="font-medium">{r.label}</span>
              <span>
                {r.avg != null ? `${r.avg} lb avg` : <span className="text-muted">no weigh-ins</span>}
                {r.change != null && (
                  <span className={`ml-2 text-xs font-semibold ${r.change <= 0 ? "text-accent-ink" : "text-hot"}`}>
                    {r.change > 0 ? "+" : ""}
                    {r.change}
                  </span>
                )}
              </span>
            </div>
            {r.measurements && (
              <p className="text-xs text-muted">
                {MEAS.filter((m) => r.measurements![m.key] != null)
                  .map((m) => `${m.label.toLowerCase()} ${r.measurements![m.key]}"`)
                  .join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
