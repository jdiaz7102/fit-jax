"use client";
import { useMemo, useState } from "react";
import { prettyDate, shortDate, todayKey, uid, weekStart } from "@/lib/dates";
import { displayToLb, lbToDisplay, validateBmi, validateBodyFat } from "@/lib/measures";
import { update, useAppData } from "@/lib/store";
import type { MeasureEntry } from "@/lib/types";
import { ScalePhoto } from "./PhotoList";

/** One Monday-morning weigh-in (weight, body fat, BMI, scale photo) per week. */
export default function WeeklyWeighIn({ compact = false }: { compact?: boolean }) {
  const data = useAppData()!;
  const unit = data.settings.measureWeightUnit;
  const thisMonday = weekStart(todayKey());
  const weekly = useMemo(
    () =>
      data.measureEntries
        .filter((e) => e.kind === "weekly")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [data.measureEntries],
  );
  const existing = weekly.find((e) => e.date === thisMonday);
  const [date, setDate] = useState(thisMonday);
  const current = weekly.find((e) => e.date === date);
  const [w, setW] = useState(() => (existing?.weightLb != null ? String(lbToDisplay(existing.weightLb, unit)) : ""));
  const [bf, setBf] = useState(() => (existing?.bodyFat != null ? String(existing.bodyFat) : ""));
  const [bmi, setBmi] = useState(() => (existing?.bmi != null ? String(existing.bmi) : ""));
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);

  const loadDate = (key: string) => {
    const monday = weekStart(key);
    setDate(monday);
    const e = weekly.find((x) => x.date === monday);
    setW(e?.weightLb != null ? String(lbToDisplay(e.weightLb, unit)) : "");
    setBf(e?.bodyFat != null ? String(e.bodyFat) : "");
    setBmi(e?.bmi != null ? String(e.bmi) : "");
    setErr("");
    setSaved(false);
  };

  const parse = (s: string) => (s.trim() === "" ? null : Number(s));

  const save = () => {
    const bodyFat = parse(bf);
    const bmiN = parse(bmi);
    const weight = parse(w);
    if (bodyFat == null && bmiN == null && weight == null) {
      setErr("Enter at least one value.");
      return;
    }
    const e1 = bodyFat != null && Number.isFinite(bodyFat) ? validateBodyFat(bodyFat) : bodyFat != null ? "Enter a number for body fat." : null;
    const e2 = bmiN != null && Number.isFinite(bmiN) ? validateBmi(bmiN) : bmiN != null ? "Enter a number for BMI." : null;
    if (e1 || e2) {
      setErr(e1 || e2 || "");
      return;
    }
    if (weight != null && (!Number.isFinite(weight) || weight <= 0)) {
      setErr("Enter a valid weight, or leave it blank.");
      return;
    }
    const monday = weekStart(date);
    const entry: MeasureEntry = {
      id: current?.id ?? uid(),
      kind: "weekly",
      date: monday,
      bodyFat,
      bmi: bmiN,
      weightLb: weight != null ? displayToLb(weight, unit) : null,
    };
    update((d) => {
      d.measureEntries = d.measureEntries.filter((x) => !(x.kind === "weekly" && x.date === monday));
      d.measureEntries.push(entry);
    });
    setDate(monday);
    setErr("");
    setSaved(true);
  };

  const past = weekly.filter((e) => e.date !== date);

  return (
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="weekly-weigh-in">
      <h2 className="font-display text-xl font-extrabold" data-testid="weekly-weigh-in-title">
        Weekly weigh-in, Monday morning
      </h2>
      <p className="mb-3 text-xs text-muted">One entry each Monday: weight, body fat %, BMI, and a photo. Past weeks stay in the list below.</p>
      <label className="mb-2 block text-xs text-muted">
        Monday
        <input
          type="date"
          className="field mt-1"
          value={date}
          data-testid="weekly-weighin-date"
          onChange={(e) => {
            if (e.target.value) loadDate(e.target.value);
          }}
        />
      </label>
      <p className="mb-2 text-xs text-muted" data-testid="weekly-weighin-monday-label">
        Saved as {prettyDate(weekStart(date))}
      </p>
      <label className="mb-2 block text-xs text-muted">
        Weight ({unit})
        <input className="field mt-1" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} data-testid="weekly-weighin-weight" />
      </label>
      <label className="mb-2 block text-xs text-muted">
        Body fat (%)
        <input className="field mt-1" inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} data-testid="weekly-weighin-bf" />
      </label>
      <label className="mb-3 block text-xs text-muted">
        BMI
        <input className="field mt-1" inputMode="decimal" value={bmi} onChange={(e) => setBmi(e.target.value)} data-testid="weekly-weighin-bmi" />
      </label>
      <div className="mb-3">
        <ScalePhoto date={date} />
      </div>
      {err && (
        <p className="mb-2 text-sm text-hot" data-testid="weekly-weighin-error">
          {err}
        </p>
      )}
      <button type="button" className="btn btn-primary min-h-12 w-full" data-testid="weekly-weighin-save" onClick={save}>
        {current ? "Update this Monday" : "Save this Monday"}
      </button>
      {saved && (
        <p className="mt-2 text-sm text-muted" data-testid="weekly-weighin-saved" role="status">
          Saved
        </p>
      )}
      {!compact && past.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-1 text-xs font-bold uppercase tracking-widest text-muted">Past weekly entries</h3>
          <ul className="divide-y divide-line text-sm" data-testid="weekly-weighin-history">
            {past.map((e) => (
              <li key={e.id}>
                <button type="button" className="flex w-full items-start justify-between gap-2 py-2 text-left" onClick={() => loadDate(e.date)} data-testid={`weekly-weighin-past-${e.date}`}>
                  <span className="font-semibold">{shortDate(e.date)}</span>
                  <span className="text-muted">
                    {[
                      e.weightLb != null ? `${lbToDisplay(e.weightLb, unit)} ${unit}` : null,
                      e.bodyFat != null ? `${e.bodyFat}%` : null,
                      e.bmi != null ? `BMI ${e.bmi}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ") || "No numbers"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
