"use client";
import { useMemo, useState } from "react";
import { update, useAppData } from "@/lib/store";
import { goalProgress, latestWeight, monthlySummaries, weeklySummaries, weightSeries } from "@/lib/body";
import { shortDate, todayKey, uid, weekStart } from "@/lib/dates";
import { compressImage, usePhotoUrl } from "@/lib/photos";
import { getAdapter } from "@/lib/storage";
import type { Measurements, PhotoAngle, PhotoMeta } from "@/lib/types";
import { Card, NumberField, ProgressBar } from "./ui";
import { LockIcon, TrashIcon } from "./Icons";

const ANGLES: PhotoAngle[] = ["front", "side", "back"];
const MEAS: (keyof Measurements)[] = ["waist", "hips", "thigh", "arm"];

export default function BodyProgress({ date }: { date: string }) {
  const data = useAppData()!;
  const s = data.settings;
  const current = latestWeight(data, date);
  const gp = goalProgress(s.startWeightLb, s.goalWeightLb, current);
  const meas = data.measurements[date] ?? { waist: null, hips: null, thigh: null, arm: null };

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-card to-card-2">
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
      </Card>

      <Card title="Morning weigh-in">
        <div className="flex items-center gap-2">
          <NumberField
            testId="body-weight-input"
            label={`Weight for ${date}`}
            value={data.weights[date] ?? null}
            placeholder="Weight"
            onChange={(v) =>
              update((d) => {
                if (v == null || !(v > 0)) delete d.weights[date];
                else d.weights[date] = v;
              })
            }
          />
          <span className="text-muted">lb</span>
        </div>
      </Card>

      <Card title="Weight history">
        <WeightChart />
      </Card>

      <Card title="Measurements" action={<span className="text-xs text-muted">inches · {shortDate(date)}</span>}>
        <div className="grid grid-cols-2 gap-2">
          {MEAS.map((k) => (
            <label key={k} className="text-xs capitalize text-muted">
              {k}
              <NumberField
                testId={`meas-${k}`}
                className="mt-1"
                value={meas[k]}
                placeholder="in"
                onChange={(v) =>
                  update((d) => {
                    const m = d.measurements[date] ?? { waist: null, hips: null, thigh: null, arm: null };
                    m[k] = v;
                    if (MEAS.every((x) => m[x] == null)) delete d.measurements[date];
                    else d.measurements[date] = m;
                  })
                }
              />
            </label>
          ))}
        </div>
      </Card>

      <Photos date={date} />
      <Summaries />
    </div>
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

function Photos({ date }: { date: string }) {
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
                  accept="image/*"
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
    <Card
      title="Summaries"
      action={
        <div className="flex gap-1 rounded-full bg-card-2 p-1 text-xs">
          {(["week", "month"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1 font-semibold ${mode === m ? "bg-accent text-on-accent" : "text-muted"}`}>
              {m === "week" ? "Weekly" : "Monthly"}
            </button>
          ))}
        </div>
      }
    >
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
                {MEAS.filter((k) => r.measurements![k] != null)
                  .map((k) => `${k} ${r.measurements![k]}"`)
                  .join(" · ")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
