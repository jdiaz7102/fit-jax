"use client";
import { useState } from "react";
import { uid } from "@/lib/dates";
import { displayToLb, validateBmi, validateBodyFat } from "@/lib/measures";
import { update, useAppData } from "@/lib/store";
import type { MeasureEntry } from "@/lib/types";
import { ScalePhoto } from "./PhotoList";

export default function QuickWeeklyForm({ defaultDate, onClose }: { defaultDate: string; onClose: () => void }) {
  const data = useAppData()!;
  const unit = data.settings.measureWeightUnit;
  const [date, setDate] = useState(defaultDate);
  const [bf, setBf] = useState("");
  const [bmi, setBmi] = useState("");
  const [w, setW] = useState("");
  const [err, setErr] = useState("");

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
    const entry: MeasureEntry = {
      id: uid(),
      kind: "weekly",
      date,
      bodyFat,
      bmi: bmiN,
      weightLb: weight != null ? displayToLb(weight, unit) : null,
    };
    update((d) => void d.measureEntries.push(entry));
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-3 sm:place-items-center" role="dialog" aria-labelledby="quick-weekly-title" data-testid="quick-weekly-form">
      <div className="w-full max-w-md rounded-3xl border border-line bg-bg p-4">
        <h2 id="quick-weekly-title" className="font-display text-xl font-extrabold">
          Quick weekly log
        </h2>
        <p className="mb-3 text-xs text-muted">Body fat and BMI from your scale. Weight is optional. At least one value is required.</p>
        <label className="mb-2 block text-xs text-muted">
          Date
          <input type="date" className="field mt-1" value={date} onChange={(e) => setDate(e.target.value)} data-testid="weekly-date" />
        </label>
        <label className="mb-2 block text-xs text-muted">
          Body fat %
          <input className="field mt-1" inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} data-testid="weekly-bf" />
        </label>
        <label className="mb-2 block text-xs text-muted">
          BMI
          <input className="field mt-1" inputMode="decimal" value={bmi} onChange={(e) => setBmi(e.target.value)} data-testid="weekly-bmi" />
        </label>
        <label className="mb-3 block text-xs text-muted">
          Weight ({unit}), optional
          <input className="field mt-1" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} data-testid="weekly-weight" />
        </label>
        <div className="mb-3">
          <ScalePhoto date={date} />
        </div>
        {err && (
          <p className="mb-2 text-sm text-hot" data-testid="weekly-error">
            {err}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-ghost min-h-12" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary min-h-12" data-testid="weekly-save" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
