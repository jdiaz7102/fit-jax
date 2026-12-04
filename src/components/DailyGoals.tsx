"use client";
import { useState } from "react";
import { uid } from "@/lib/dates";
import { update, updateDay, useAppData } from "@/lib/store";
import { servingCount, waterGoal } from "@/lib/completion";
import { activeTrackers, HYDRATION_TRACKER_ID, isHydrationTracker, trackerDone, trackerPct, trackerTarget, trackerValue, trackersProgress } from "@/lib/trackers";
import type { TrackerDef, TrackerKind } from "@/lib/types";
import { CheckBox, ProgressBar } from "./ui";
import { useToast } from "./Toast";

export default function DailyGoals({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const items = activeTrackers(data.trackers);
  const prog = trackersProgress(data.trackers, day, data);
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState("");

  const add = (partial: Omit<TrackerDef, "id" | "active">) => {
    if (data.trackers.some((t) => t.label.toLowerCase() === partial.label.toLowerCase() && t.active)) return;
    update((d) => void d.trackers.push({ ...partial, id: uid(), active: true }));
  };
  const addWater = () => {
    if (data.trackers.some((t) => isHydrationTracker(t) && t.active)) return;
    update((d) => void d.trackers.push({ id: HYDRATION_TRACKER_ID, label: "Water", kind: "count", target: null, active: true }));
  };

  return (
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="daily-goals">
      <div className="mb-3 flex items-end justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Daily Goals</p>
          <p className="font-display text-xl font-extrabold" data-testid="goals-count">
            {items.length ? `${prog.done} of ${prog.total} goals done` : "No goals yet"}
          </p>
        </div>
        <button type="button" className="btn btn-ghost min-h-12 px-3 text-sm" data-testid="manage-goals" onClick={() => setOpen(true)}>
          Manage goals
        </button>
      </div>

      {!items.length ? (
        <EmptyAdd custom={custom} setCustom={setCustom} add={add} addWater={addWater} />
      ) : (
        <ul className="space-y-3">
          {items.map((t) => (
            <GoalRow key={t.id} def={t} date={date} />
          ))}
        </ul>
      )}

      {open && <ManageSheet date={date} onClose={() => setOpen(false)} add={add} addWater={addWater} />}
    </section>
  );
}

function EmptyAdd({ custom, setCustom, add, addWater }: { custom: string; setCustom: (s: string) => void; add: (p: Omit<TrackerDef, "id" | "active">) => void; addWater: () => void }) {
  return (
    <div>
      <p className="mb-2 text-sm text-muted">Add a goal to start tracking. Nothing is added until you tap.</p>
      <div className="mb-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost min-h-12" data-testid="chip-water" onClick={() => addWater()}>
          Water
        </button>
        <button type="button" className="btn btn-ghost min-h-12" data-testid="chip-steps" onClick={() => add({ label: "Steps", kind: "number", target: 10000 })}>
          Steps
        </button>
      </div>
      <div className="flex gap-2">
        <input className="field" placeholder="Custom goal" value={custom} data-testid="custom-goal" onChange={(e) => setCustom(e.target.value)} />
        <button
          type="button"
          className="btn btn-primary min-h-12 shrink-0"
          data-testid="add-custom-goal"
          onClick={() => {
            const n = custom.trim().slice(0, 40);
            if (!n) return;
            add({ label: n, kind: "check", target: null });
            setCustom("");
          }}
        >
          Add goal
        </button>
      </div>
    </div>
  );
}

function GoalRow({ def, date }: { def: TrackerDef; date: string }) {
  const data = useAppData()!;
  const { showToast } = useToast();
  const day = data.days[date];
  const hydro = isHydrationTracker(def);
  const done = trackerDone(def, day, data);
  const pct = trackerPct(def, day, data);
  const raw = trackerValue(def, day, data);
  const target = trackerTarget(def, day, data);
  const setNum = (n: number) => {
    if (hydro) {
      const oz = data.settings.servingOz;
      const goalCount = servingCount(waterGoal(data, day), oz);
      const cur = typeof raw === "number" ? raw : 0;
      if (n > cur) {
        let extraId: string | null = null;
        let servingIndex = -1;
        updateDay(date, (d) => {
          const arr = [...d.servings];
          while (arr.length < goalCount) arr.push(false);
          const i = arr.findIndex((x) => !x);
          if (i >= 0) {
            arr[i] = true;
            servingIndex = i;
          } else {
            extraId = uid();
            d.waterExtras.push({ id: extraId, oz, at: new Date().toISOString() });
          }
          d.servings = arr;
        });
        showToast(`Added ${oz} oz`, () =>
          updateDay(date, (d) => {
            if (extraId) d.waterExtras = d.waterExtras.filter((x) => x.id !== extraId);
            else if (servingIndex >= 0) {
              const arr = [...d.servings];
              arr[servingIndex] = false;
              d.servings = arr;
            }
          }),
        );
      } else if (n < cur) {
        let extra: { id: string; oz: number; at: string } | null = null;
        let servingIndex = -1;
        updateDay(date, (d) => {
          const arr = [...d.servings];
          const i = arr.lastIndexOf(true);
          if (i >= 0) {
            arr[i] = false;
            servingIndex = i;
          } else if (d.waterExtras.length) {
            extra = d.waterExtras[d.waterExtras.length - 1] ?? null;
            d.waterExtras = d.waterExtras.slice(0, -1);
          }
          d.servings = arr;
        });
        showToast(`Removed ${oz} oz`, () =>
          updateDay(date, (d) => {
            if (extra) d.waterExtras.push(extra);
            else if (servingIndex >= 0) {
              const arr = [...d.servings];
              while (arr.length <= servingIndex) arr.push(false);
              arr[servingIndex] = true;
              d.servings = arr;
            }
          }),
        );
      }
      return;
    }
    updateDay(date, (d) => void (d.trackers = { ...(d.trackers ?? {}), [def.id]: Math.max(0, n) }));
  };

  return (
    <li className={`rounded-2xl border p-3 ${done ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"}`} data-testid={`goal-${def.id}`}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="font-semibold">{def.label}</span>
        {def.kind !== "check" && target != null && <span className="text-xs text-muted">{typeof raw === "number" ? raw : 0} / {target}{hydro ? " glasses" : ""}</span>}
      </div>
      {def.kind === "check" ? (
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            className="peer sr-only"
            checked={done}
            data-testid={`goal-check-${def.id}`}
            onChange={(e) => updateDay(date, (d) => void (d.trackers = { ...(d.trackers ?? {}), [def.id]: e.target.checked }))}
          />
          <CheckBox checked={done} />
          <span className="text-sm text-muted">{done ? "Done" : "Not yet"}</span>
        </label>
      ) : def.kind === "count" ? (
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-ghost min-h-12 min-w-12" data-testid={`goal-minus-${def.id}`} onClick={() => setNum((typeof raw === "number" ? raw : 0) - 1)} aria-label="Decrease">
            −
          </button>
          <span className="min-w-10 text-center font-display text-2xl font-extrabold" data-testid={`goal-value-${def.id}`}>
            {typeof raw === "number" ? raw : 0}
          </span>
          <button type="button" className="btn btn-primary min-h-12 min-w-12 !px-0" data-testid={`goal-plus-${def.id}`} onClick={() => setNum((typeof raw === "number" ? raw : 0) + 1)} aria-label="Increase">
            +
          </button>
        </div>
      ) : (
        <label className="block text-xs text-muted">
          Today&apos;s number{def.label === "Steps" ? " (typed — this app can&apos;t read steps from your phone)" : ""}
          <input
            className="field mt-1"
            inputMode="numeric"
            data-testid={`goal-number-${def.id}`}
            value={typeof raw === "number" && raw > 0 ? String(raw) : ""}
            placeholder={def.target ? String(def.target) : "0"}
            onChange={(e) => {
              const n = e.target.value === "" ? 0 : Number(e.target.value);
              if (!Number.isFinite(n)) return;
              setNum(n);
            }}
          />
        </label>
      )}
      {hydro && <p className="mt-1 text-xs text-muted">Uses your Hydration log ({data.settings.servingOz} oz glasses).</p>}
      {def.kind !== "check" && <div className="mt-2"><ProgressBar value={pct} max={100} color={done ? "accent" : "accent"} label={`${def.label} progress`} /></div>}
    </li>
  );
}

function ManageSheet({ onClose, add, addWater }: { date?: string; onClose: () => void; add: (p: Omit<TrackerDef, "id" | "active">) => void; addWater: () => void }) {
  const data = useAppData()!;
  const [custom, setCustom] = useState("");
  const move = (id: string, dir: -1 | 1) =>
    update((d) => {
      const i = d.trackers.findIndex((t) => t.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= d.trackers.length) return;
      const next = [...d.trackers];
      [next[i], next[j]] = [next[j], next[i]];
      d.trackers = next;
    });

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-3" role="dialog" aria-labelledby="manage-goals-title" data-testid="manage-goals-sheet">
      <div className="max-h-[86dvh] w-full max-w-xl overflow-y-auto rounded-3xl border border-line bg-bg p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="manage-goals-title" className="font-display text-xl font-extrabold">
            Manage goals
          </h2>
          <button type="button" className="btn btn-ghost min-h-12" onClick={onClose} data-testid="close-manage-goals">
            Done
          </button>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <button type="button" className="btn btn-ghost min-h-12" data-testid="chip-water-sheet" onClick={addWater}>
            Water
          </button>
          <button type="button" className="btn btn-ghost min-h-12" data-testid="chip-steps-sheet" onClick={() => add({ label: "Steps", kind: "number", target: 10000 })}>
            Steps
          </button>
        </div>
        <div className="mb-4 flex gap-2">
          <input className="field" placeholder="Custom goal" value={custom} onChange={(e) => setCustom(e.target.value)} />
          <button
            type="button"
            className="btn btn-primary min-h-12 shrink-0"
            onClick={() => {
              const n = custom.trim().slice(0, 40);
              if (!n) return;
              add({ label: n, kind: "check", target: null });
              setCustom("");
            }}
          >
            Add goal
          </button>
        </div>
        <ul className="space-y-2">
          {data.trackers.map((t, i) => (
            <li key={t.id} className="rounded-2xl border border-line bg-card p-3">
              <div className="flex items-center gap-2">
                <input className="field !py-2" aria-label="Goal name" value={t.label} onChange={(e) => update((d) => void (d.trackers.find((x) => x.id === t.id)!.label = e.target.value.slice(0, 40)))} />
                <button type="button" className="btn btn-ghost min-h-12 min-w-12 !px-0" disabled={i === 0} onClick={() => move(t.id, -1)} aria-label="Move up">
                  ↑
                </button>
                <button type="button" className="btn btn-ghost min-h-12 min-w-12 !px-0" disabled={i === data.trackers.length - 1} onClick={() => move(t.id, 1)} aria-label="Move down">
                  ↓
                </button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <select
                  className="field !w-auto !py-2"
                  aria-label="Goal type"
                  value={t.kind}
                  onChange={(e) => update((d) => void (d.trackers.find((x) => x.id === t.id)!.kind = e.target.value as TrackerKind))}
                >
                  <option value="check">Check</option>
                  <option value="count">Count</option>
                  <option value="number">Number</option>
                </select>
                {t.kind !== "check" && (
                  <label className="flex items-center gap-2 text-sm">
                    Target
                    <input
                      className="field !w-24 !py-2"
                      inputMode="numeric"
                      value={t.target ?? ""}
                      onChange={(e) => update((d) => void (d.trackers.find((x) => x.id === t.id)!.target = e.target.value === "" ? null : Number(e.target.value) || null))}
                    />
                  </label>
                )}
                <button
                  type="button"
                  className="ml-auto text-sm text-hot"
                  onClick={() => confirm(`Remove ${t.label}?`) && update((d) => void (d.trackers = d.trackers.filter((x) => x.id !== t.id)))}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
