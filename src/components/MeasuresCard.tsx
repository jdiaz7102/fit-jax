"use client";
import Link from "next/link";
import { useState } from "react";
import {
  BODY_KEYS,
  BUILTIN,
  changeVsPrevious,
  firstMonthlyWeight,
  formatDelta,
  formatValue,
  lbToDisplay,
  latestMonthly,
  latestPoint,
  monthlyChange,
  needsMonthlyNudge,
  weightGoalStatus,
} from "@/lib/measures";
import { useAppData } from "@/lib/store";
import { LockedPhoto, PhotoAreaGate } from "./PhotoPin";
import { ChevronRight, LockIcon } from "./Icons";
import QuickWeeklyForm from "./QuickWeeklyForm";
import { BodyPhotos, PhotoCompare } from "./PhotoList";

export default function MeasuresCard({ date }: { date: string }) {
  const data = useAppData()!;
  const s = data.settings;
  const entries = data.measureEntries;
  const [quick, setQuick] = useState(false);
  const nudge = needsMonthlyNudge(entries, date);
  const latestW = latestPoint(entries, "weightLb");
  const startW = firstMonthlyWeight(entries);
  const goal = weightGoalStatus(latestW?.value ?? null, startW, s.weightGoalLowLb, s.weightGoalHighLb);
  const month = latestMonthly(entries);

  return (
    <div className="space-y-4" data-testid="measures-card">
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="monthly-weigh-in">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Measurements</p>
          <h2 className="font-display text-xl font-extrabold">Monthly weigh-in</h2>
        </div>
        {data.goalPhotoId && (
          <LockedPhoto id={data.goalPhotoId} alt="Goal photo" className="h-14 w-14 shrink-0 rounded-2xl object-cover" testId="goal-photo-thumb" />
        )}
      </div>

      <p className="mb-2 text-sm" data-testid="weight-goal-line">
        Goal {lbToDisplay(s.weightGoalLowLb, s.measureWeightUnit)} to {lbToDisplay(s.weightGoalHighLb, s.measureWeightUnit)} {s.measureWeightUnit}
      </p>
      {goal.state === "none" ? (
        <p className="mb-3 text-sm text-muted">Log your first measurements</p>
      ) : (
        <div className="mb-3">
          <div className="mb-1 h-2 overflow-hidden rounded-full bg-card-2" role="progressbar" aria-valuenow={goal.pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-accent" style={{ width: `${goal.pct}%` }} />
          </div>
          <p className="text-sm" data-testid="weight-goal-status">
            {goal.state === "above" && `${lbToDisplay(goal.deltaLb, s.measureWeightUnit)} ${s.measureWeightUnit} to reach the range`}
            {goal.state === "inside" && "In your goal range"}
            {goal.state === "below" && `Below your range by ${lbToDisplay(goal.deltaLb, s.measureWeightUnit)} ${s.measureWeightUnit}`}
          </p>
        </div>
      )}

      {nudge && (
        <p className="mb-3 rounded-2xl bg-accent/10 px-3 py-2 text-sm" data-testid="measures-nudge">
          Time for this month&apos;s measurements
        </p>
      )}

      <ul className="mb-3 space-y-1 text-sm" data-testid="measures-latest">
        {latestW && (
          <li>
            Weight {formatValue(latestW.value, "weight", s)}{" "}
            {changeVsPrevious(entries, "weightLb") && (
              <span className="text-xs text-muted">
                {formatDelta(changeVsPrevious(entries, "weightLb")!.delta, "weight", s)} since last log, {fmt(changeVsPrevious(entries, "weightLb")!.prevDate)}
              </span>
            )}
          </li>
        )}
        {(["bodyFat", "bmi"] as const).map((k) => {
          const p = latestPoint(entries, k);
          const meta = BUILTIN.find((b) => b.key === k)!;
          if (!p) return null;
          const ch = changeVsPrevious(entries, k);
          return (
            <li key={k}>
              {meta.label} {formatValue(p.value, meta.kind, s)}{" "}
              {ch && (
                <span className="text-xs text-muted">
                  {formatDelta(ch.delta, meta.kind, s)} since last log, {fmt(ch.prevDate)}
                </span>
              )}
            </li>
          );
        })}
        {month &&
          BODY_KEYS.map((k) => {
            const meta = BUILTIN.find((b) => b.key === k)!;
            const v = month[k];
            if (typeof v !== "number") return null;
            const ch = monthlyChange(entries, k);
            return (
              <li key={k}>
                {meta.label} {formatValue(v, "length", s)}{" "}
                {ch && <span className="text-xs text-muted">{formatDelta(ch.delta, "length", s)} since last log, {fmt(ch.prevDate)}</span>}
              </li>
            );
          })}
      </ul>

      <div className="grid grid-cols-1 gap-2">
        <button type="button" className="btn btn-primary min-h-12 w-full" data-testid="quick-weekly" onClick={() => setQuick(true)}>
          Quick weekly log
        </button>
        <Link href="/measures/" className="btn btn-ghost min-h-12 w-full" data-testid="open-measures">
          Log measurements <ChevronRight size={16} />
        </Link>
      </div>
      {quick && <QuickWeeklyForm defaultDate={date} onClose={() => setQuick(false)} />}
    </section>
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="monthly-pictures">
      <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Measurements</p>
      <h2 className="mb-3 font-display text-xl font-extrabold">Monthly pictures</h2>
      <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
        <LockIcon size={14} /> Photos stay on this device only (never uploaded).
      </p>
      <PhotoAreaGate>
        <BodyPhotos date={date} scope="month" listTestId="monthly-photo-list" emptyTestId="monthly-no-photos" />
        <div className="mt-4">
          <h3 className="mb-2 font-display text-sm font-bold uppercase tracking-wider">Compare</h3>
          <PhotoCompare />
        </div>
      </PhotoAreaGate>
    </section>
    </div>
  );
}

function fmt(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
