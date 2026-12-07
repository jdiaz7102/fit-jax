"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { todayKey, uid } from "@/lib/dates";
import { compressImage, isPhotoFile, PHOTO_ACCEPT } from "@/lib/photos";
import { LockedPhoto, PhotoAreaGate, usePhotoPin } from "@/components/PhotoPin";
import { getAdapter } from "@/lib/storage";
import { update, useAppData } from "@/lib/store";
import {
  BODY_KEYS,
  BUILTIN,
  changeVsPrevious,
  displayToIn,
  displayToLb,
  firstMonthlyWeight,
  formatDelta,
  formatValue,
  GOAL_PHOTO_ID,
  hasAnyValue,
  inToDisplay,
  latestPoint,
  lbToDisplay,
  metricSeries,
  monthlyChange,
  monthlyFor,
  monthKey,
  needsMonthlyNudge,
  validateBmi,
  validateBodyFat,
  weightGoalStatus,
} from "@/lib/measures";
import type { MeasureEntry } from "@/lib/types";
import type { BuiltinKey } from "@/lib/measures";
import MeasureTrend from "@/components/MeasureTrend";
import QuickWeeklyForm from "@/components/QuickWeeklyForm";
import { BodyPhotos, PhotoCompare } from "@/components/PhotoList";
import { LockIcon } from "@/components/Icons";
import { PageHeader } from "@/components/ui";

type Draft = {
  date: string;
  weightLb: string;
  waistIn: string;
  hipsIn: string;
  chestIn: string;
  armsIn: string;
  thighsIn: string;
  bodyFat: string;
  bmi: string;
  custom: Record<string, string>;
};

const emptyDraft = (date: string): Draft => ({
  date,
  weightLb: "",
  waistIn: "",
  hipsIn: "",
  chestIn: "",
  armsIn: "",
  thighsIn: "",
  bodyFat: "",
  bmi: "",
  custom: {},
});

export default function MeasuresPage() {
  const data = useAppData()!;
  const s = data.settings;
  const today = todayKey();
  const entries = [...data.measureEntries].sort((a, b) => b.date.localeCompare(a.date));
  const [quick, setQuick] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft(today));
  const [err, setErr] = useState("");
  const [enlarge, setEnlarge] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customUnit, setCustomUnit] = useState("in");
  const fileRef = useRef<HTMLInputElement>(null);
  const [photoError, setPhotoError] = useState("");
  const hasGoal = !!data.goalPhotoId;
  const { unlocked } = usePhotoPin();
  const nudge = needsMonthlyNudge(data.measureEntries, today);
  const latestW = latestPoint(data.measureEntries, "weightLb");
  const goal = weightGoalStatus(latestW?.value ?? null, firstMonthlyWeight(data.measureEntries), s.weightGoalLowLb, s.weightGoalHighLb);

  const setField = (k: BuiltinKey, v: string) => setDraft((d) => ({ ...d, [k]: v }));

  const openNew = () => {
    const existing = monthlyFor(data.measureEntries, monthKey(today));
    if (existing) {
      if (!confirm("You already have measurements for this month. Edit that entry?")) return;
      startEdit(existing);
      return;
    }
    setEditing("new");
    setDraft(emptyDraft(today));
    setErr("");
  };

  const startEdit = (e: MeasureEntry) => {
    setEditing(e.id);
    const d = emptyDraft(e.date);
    for (const b of BUILTIN) {
      const v = e[b.key];
      if (typeof v !== "number") continue;
      d[b.key] = String(b.kind === "weight" ? lbToDisplay(v, s.measureWeightUnit) : b.kind === "length" ? inToDisplay(v, s.measureLengthUnit) : v);
    }
    d.custom = Object.fromEntries(Object.entries(e.custom ?? {}).filter(([, v]) => typeof v === "number").map(([k, v]) => [k, String(v)]));
    setDraft(d);
    setErr("");
  };

  const saveMonthly = () => {
    const num = (k: BuiltinKey) => {
      const raw = draft[k].trim();
      if (!raw) return null;
      const n = Number(raw);
      return Number.isFinite(n) ? n : NaN;
    };
    const bodyFat = num("bodyFat");
    const bmi = num("bmi");
    if (Number.isNaN(bodyFat) || Number.isNaN(bmi)) {
      setErr("Use numbers only.");
      return;
    }
    const e1 = validateBodyFat(bodyFat);
    const e2 = validateBmi(bmi);
    if (e1 || e2) {
      setErr(e1 || e2 || "");
      return;
    }
    const toStore = (k: BuiltinKey, kind: (typeof BUILTIN)[number]["kind"]) => {
      const n = num(k);
      if (n == null) return null;
      if (!Number.isFinite(n) || n <= 0) return NaN;
      if (kind === "weight") return displayToLb(n, s.measureWeightUnit);
      if (kind === "length") return displayToIn(n, s.measureLengthUnit);
      return n;
    };
    const entry: MeasureEntry = {
      id: editing && editing !== "new" ? editing : uid(),
      kind: "monthly",
      date: draft.date || today,
      weightLb: toStore("weightLb", "weight"),
      waistIn: toStore("waistIn", "length"),
      hipsIn: toStore("hipsIn", "length"),
      chestIn: toStore("chestIn", "length"),
      armsIn: toStore("armsIn", "length"),
      thighsIn: toStore("thighsIn", "length"),
      bodyFat,
      bmi,
      custom: Object.fromEntries(
        data.customMeasureDefs.map((c) => {
          const raw = draft.custom[c.id]?.trim();
          const n = raw ? Number(raw) : null;
          return [c.id, n != null && Number.isFinite(n) ? n : null];
        }),
      ),
    };
    if (BUILTIN.some((b) => Number.isNaN(entry[b.key] as number))) {
      setErr("Use valid numbers, or leave a field blank.");
      return;
    }
    if (!hasAnyValue(entry)) {
      setErr("Enter at least one measurement.");
      return;
    }
    const month = monthKey(entry.date);
    const other = monthlyFor(data.measureEntries, month);
    if (other && other.id !== entry.id) {
      if (!confirm("This will replace this month's measurements. Continue?")) return;
    }
    update((d) => {
      d.measureEntries = d.measureEntries.filter((x) => !(x.kind === "monthly" && monthKey(x.date) === month));
      d.measureEntries.push(entry);
    });
    setEditing(null);
  };

  const onPhoto = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError("");
    if (!isPhotoFile(file)) {
      setPhotoError("Choose a photo (PNG, JPEG, or HEIC if your phone can open it).");
      return;
    }
    try {
      const blob = await compressImage(file, 1200);
      await getAdapter().putPhoto(GOAL_PHOTO_ID, blob);
      update((d) => void (d.goalPhotoId = GOAL_PHOTO_ID));
    } catch {
      setPhotoError("This photo couldn't be read on this device. Try a PNG or JPEG.");
    }
  };

  const removePhoto = async () => {
    if (!confirm("Remove your goal photo from this device?")) return;
    await getAdapter().deletePhoto(GOAL_PHOTO_ID);
    update((d) => void delete d.goalPhotoId);
  };

  const setGoal = (which: "low" | "high", display: string) => {
    const n = Number(display);
    if (!Number.isFinite(n) || n <= 0) return;
    const lb = displayToLb(n, s.measureWeightUnit);
    update((d) => {
      if (which === "low") d.settings.weightGoalLowLb = lb;
      else d.settings.weightGoalHighLb = lb;
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Measurements" sub="Monthly weigh-in and Monthly pictures, plus a quick weekly log for body fat and BMI." />

      {nudge && (
        <p className="rounded-2xl bg-accent/10 px-3 py-2 text-sm" data-testid="measures-nudge">
          Time for this month&apos;s measurements
        </p>
      )}

      <PhotoAreaGate>
      <section className="rounded-3xl border border-line bg-card p-4">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider">Goal photo</h2>
        <p className="mb-2 text-xs text-muted">Stored only on this device. Not uploaded, and left out of backups unless you include private items.</p>
        <div className="flex items-center gap-3">
          {hasGoal ? (
            <div className="shrink-0">
              <LockedPhoto id={data.goalPhotoId} alt="Goal photo" className="h-24 w-24 rounded-2xl object-cover" testId="goal-photo" onOpen={() => setEnlarge(true)} />
            </div>
          ) : (
            <div className="grid h-24 w-24 place-items-center rounded-2xl border border-dashed border-line text-xs text-muted">No photo</div>
          )}
          <div className="space-y-2">
            <button type="button" className="btn btn-ghost min-h-12 w-full" data-testid="add-goal-photo" onClick={() => fileRef.current?.click()}>
              {hasGoal ? "Replace photo" : "Add photo"}
            </button>
            {hasGoal && (
              <button type="button" className="btn btn-ghost min-h-12 w-full text-hot" data-testid="remove-goal-photo" onClick={() => void removePhoto()}>
                Remove
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept={PHOTO_ACCEPT}
              className="sr-only"
              data-testid="goal-photo-input"
              onChange={(e) => {
                const input = e.currentTarget;
                const f = input.files?.[0];
                void onPhoto(f).finally(() => {
                  input.value = "";
                });
              }}
            />
            {photoError && <p className="text-xs text-hot" data-testid="goal-photo-error">{photoError}</p>}
          </div>
        </div>
      </section>
      </PhotoAreaGate>

      <section className="rounded-3xl border border-line bg-card p-4">
        <h2 className="font-display text-sm font-bold uppercase tracking-wider">Weight goal</h2>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <label className="text-xs text-muted">
            Low ({s.measureWeightUnit})
            <input className="field mt-1" inputMode="decimal" data-testid="goal-low" defaultValue={lbToDisplay(s.weightGoalLowLb, s.measureWeightUnit)} onBlur={(e) => setGoal("low", e.target.value)} />
          </label>
          <label className="text-xs text-muted">
            High ({s.measureWeightUnit})
            <input className="field mt-1" inputMode="decimal" data-testid="goal-high" defaultValue={lbToDisplay(s.weightGoalHighLb, s.measureWeightUnit)} onBlur={(e) => setGoal("high", e.target.value)} />
          </label>
        </div>
        <p className="mt-2 text-sm" data-testid="weight-goal-status">
          {goal.state === "none" && "Log your first measurements"}
          {goal.state === "above" && `${goal.deltaLb} lb to reach the range`}
          {goal.state === "inside" && "In your goal range"}
          {goal.state === "below" && `Below your range by ${goal.deltaLb} lb`}
        </p>
      </section>

      <section className="rounded-3xl border border-line bg-card p-4">
        <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-wider">Units (display only)</h2>
        <div className="flex gap-2">
          {(["lb", "kg"] as const).map((u) => (
            <button key={u} type="button" className={`btn min-h-12 flex-1 ${s.measureWeightUnit === u ? "btn-primary" : "btn-ghost"}`} onClick={() => update((d) => void (d.settings.measureWeightUnit = u))}>
              {u}
            </button>
          ))}
          {(["in", "cm"] as const).map((u) => (
            <button key={u} type="button" className={`btn min-h-12 flex-1 ${s.measureLengthUnit === u ? "btn-primary" : "btn-ghost"}`} onClick={() => update((d) => void (d.settings.measureLengthUnit = u))}>
              {u}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">Weight is stored in pounds and body size in inches; these buttons only change how numbers are shown. Body fat and BMI are never converted.</p>
      </section>

      <h2 className="font-display text-xl font-extrabold" data-testid="monthly-weigh-in-title">Monthly weigh-in</h2>

      <div className="grid grid-cols-1 gap-2">
        <button type="button" className="btn btn-primary min-h-12 w-full" data-testid="log-monthly" onClick={openNew}>
          Log measurements
        </button>
        <button type="button" className="btn btn-ghost min-h-12 w-full" data-testid="quick-weekly" onClick={() => setQuick(true)}>
          Quick weekly log
        </button>
      </div>

      {editing && (
        <section className="rounded-3xl border border-line bg-card p-4" data-testid="monthly-form">
          <h2 className="mb-2 font-display text-lg font-extrabold">{editing === "new" ? "This month" : "Edit entry"}</h2>
          <label className="mb-2 block text-xs text-muted">
            Date
            <input type="date" className="field mt-1" value={draft.date} onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))} data-testid="monthly-date" />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {BUILTIN.map((b) => (
              <label key={b.key} className="text-xs text-muted">
                {b.label}
                {b.kind === "weight" ? ` (${s.measureWeightUnit})` : b.kind === "length" ? ` (${s.measureLengthUnit})` : b.kind === "bf" ? " (%)" : ""}
                <input className="field mt-1" inputMode="decimal" value={draft[b.key]} onChange={(e) => setField(b.key, e.target.value)} data-testid={`meas-${b.key}`} />
              </label>
            ))}
            {data.customMeasureDefs.map((c) => (
              <label key={c.id} className="text-xs text-muted">
                {c.name} {c.unit && `(${c.unit})`}
                <input
                  className="field mt-1"
                  inputMode="decimal"
                  value={draft.custom[c.id] ?? ""}
                  onChange={(e) => setDraft((d) => ({ ...d, custom: { ...d.custom, [c.id]: e.target.value } }))}
                />
              </label>
            ))}
          </div>
          {err && (
            <p className="mt-2 text-sm text-hot" data-testid="monthly-error">
              {err}
            </p>
          )}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-ghost min-h-12" onClick={() => setEditing(null)}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary min-h-12" data-testid="save-monthly" onClick={saveMonthly}>
              Save
            </button>
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-card p-4">
        <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-wider">Custom measurements</h2>
        <div className="mb-2 flex gap-2">
          <input className="field" placeholder="Name (e.g. Neck)" value={customName} onChange={(e) => setCustomName(e.target.value)} data-testid="custom-meas-name" />
          <input className="field !w-20" placeholder="Unit" value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} />
          <button
            type="button"
            className="btn btn-ghost min-h-12 shrink-0"
            data-testid="add-custom-meas"
            onClick={() => {
              const name = customName.trim().slice(0, 24);
              if (!name) return;
              update((d) => void d.customMeasureDefs.push({ id: uid(), name, unit: customUnit.trim().slice(0, 12) }));
              setCustomName("");
            }}
          >
            Add
          </button>
        </div>
        <ul className="space-y-1 text-sm">
          {data.customMeasureDefs.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2">
              <input className="field !py-1.5" value={c.name} aria-label="Custom name" onChange={(e) => update((d) => void (d.customMeasureDefs.find((x) => x.id === c.id)!.name = e.target.value.slice(0, 24)))} />
              <input className="field !w-20 !py-1.5" value={c.unit} aria-label="Custom unit" onChange={(e) => update((d) => void (d.customMeasureDefs.find((x) => x.id === c.id)!.unit = e.target.value.slice(0, 12)))} />
              <button type="button" className="text-hot text-sm" onClick={() => confirm(`Remove ${c.name}?`) && update((d) => void (d.customMeasureDefs = d.customMeasureDefs.filter((x) => x.id !== c.id)))}>
                Delete
              </button>
            </li>
          ))}
        </ul>
      </section>

      {BUILTIN.map((b) => {
        const pts = metricSeries(data.measureEntries, b.key);
        if (!pts.length) return null;
        const latest = pts[pts.length - 1];
        const ch = BODY_KEYS.includes(b.key) ? monthlyChange(data.measureEntries, b.key) : changeVsPrevious(data.measureEntries, b.key);
        return (
          <section key={b.key} className="rounded-3xl border border-line bg-card p-4" data-testid={`trend-${b.key}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider">{b.label}</h2>
              <p className="text-sm">
                {formatValue(latest.value, b.kind, s)}
                {ch && <span className="ml-2 text-xs text-muted">{formatDelta(ch.delta, b.kind, s)} since last log, {ch.prevDate.slice(5)}</span>}
              </p>
            </div>
            <MeasureTrend
              points={pts}
              label={`${b.label} trend`}
              band={b.key === "weightLb" ? { low: s.weightGoalLowLb, high: s.weightGoalHighLb } : undefined}
            />
          </section>
        );
      })}

      <section className="rounded-3xl border border-line bg-card p-4" data-testid="monthly-pictures">
        <h2 className="font-display text-xl font-extrabold">Monthly pictures</h2>
        <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
          <LockIcon size={14} /> Photos stay on this device only (never uploaded).
        </p>
        <PhotoAreaGate>
          <BodyPhotos date={today} scope="month" listTestId="monthly-photo-list" emptyTestId="monthly-no-photos" />
          <div className="mt-4">
            <h3 className="mb-2 font-display text-sm font-bold uppercase tracking-wider">Compare</h3>
            <PhotoCompare />
          </div>
        </PhotoAreaGate>
      </section>

      <section className="rounded-3xl border border-line bg-card p-4">
        <h2 className="mb-2 font-display text-sm font-bold uppercase tracking-wider">History</h2>
        {entries.length ? (
          <ul className="divide-y divide-line text-sm" data-testid="measure-history">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 py-2">
                <div>
                  <p className="font-semibold">
                    {e.date} · {e.kind === "weekly" ? "Weekly" : "Monthly"}
                  </p>
                  <p className="text-xs text-muted">
                    {BUILTIN.filter((b) => typeof e[b.key] === "number")
                      .map((b) => `${b.label} ${formatValue(e[b.key] as number, b.kind, s)}`)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex gap-2">
                  {e.kind === "monthly" && (
                    <button type="button" className="text-xs text-accent-ink" onClick={() => startEdit(e)}>
                      Edit
                    </button>
                  )}
                  <button
                    type="button"
                    className="text-xs text-hot"
                    onClick={() => confirm("Delete this entry?") && update((d) => void (d.measureEntries = d.measureEntries.filter((x) => x.id !== e.id)))}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No entries yet.</p>
        )}
      </section>

      {quick && <QuickWeeklyForm defaultDate={today} onClose={() => setQuick(false)} />}
      {enlarge && hasGoal && unlocked && (
        <button type="button" className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" onClick={() => setEnlarge(false)} data-testid="goal-photo-large">
          <LockedPhoto id={data.goalPhotoId} alt="Goal photo, enlarged" className="max-h-[90dvh] max-w-full rounded-2xl" />
        </button>
      )}
      <p className="text-center text-xs text-muted">
        <Link href="/" className="text-accent-ink">
          ← Back to home
        </Link>
      </p>
    </div>
  );
}
