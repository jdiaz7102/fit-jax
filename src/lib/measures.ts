import type { MeasureEntry, MeasureKind, Settings } from "./types";

export const GOAL_PHOTO_ID = "goal-physique";

export const KG_PER_LB = 0.45359237;
export const CM_PER_IN = 2.54;

export type BuiltinKey = "weightLb" | "waistIn" | "hipsIn" | "chestIn" | "armsIn" | "thighsIn" | "bodyFat" | "bmi";

export const BODY_KEYS: BuiltinKey[] = ["waistIn", "hipsIn", "chestIn", "armsIn", "thighsIn"];

export const BUILTIN: { key: BuiltinKey; label: string; kind: "weight" | "length" | "bf" | "bmi" }[] = [
  { key: "weightLb", label: "Weight", kind: "weight" },
  { key: "waistIn", label: "Waist", kind: "length" },
  { key: "hipsIn", label: "Hips", kind: "length" },
  { key: "chestIn", label: "Chest", kind: "length" },
  { key: "armsIn", label: "Arms", kind: "length" },
  { key: "thighsIn", label: "Thighs", kind: "length" },
  { key: "bodyFat", label: "Body fat", kind: "bf" },
  { key: "bmi", label: "BMI", kind: "bmi" },
];

export function monthKey(date: string): string {
  return date.slice(0, 7);
}

export function entryValue(e: MeasureEntry, key: BuiltinKey): number | null {
  const v = e[key];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function monthlyFor(entries: MeasureEntry[], month: string): MeasureEntry | undefined {
  return entries
    .filter((e) => e.kind === "monthly" && monthKey(e.date) === month)
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
}

export function needsMonthlyNudge(entries: MeasureEntry[], today: string): boolean {
  return !monthlyFor(entries, monthKey(today));
}

/** Dated points for a metric. Body-size fields use monthly entries only; weight / body fat / BMI use every log. */
export function metricSeries(entries: MeasureEntry[], key: BuiltinKey): { date: string; value: number; kind: MeasureKind; id: string }[] {
  const monthlyOnly = BODY_KEYS.includes(key);
  return entries
    .filter((e) => !monthlyOnly || e.kind === "monthly")
    .map((e) => {
      const value = entryValue(e, key);
      return value == null ? null : { date: e.date, value, kind: e.kind, id: e.id };
    })
    .filter((x): x is { date: string; value: number; kind: MeasureKind; id: string } => !!x)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export function latestPoint(entries: MeasureEntry[], key: BuiltinKey) {
  const s = metricSeries(entries, key);
  return s[s.length - 1] ?? null;
}

export function previousPoint(entries: MeasureEntry[], key: BuiltinKey, beforeDate: string, beforeId?: string) {
  const s = metricSeries(entries, key).filter((p) => p.date < beforeDate || (p.date === beforeDate && (!beforeId || p.id < beforeId)));
  return s[s.length - 1] ?? null;
}

export interface MetricChange {
  latest: number;
  latestDate: string;
  prev: number;
  prevDate: string;
  delta: number;
}

/** Change vs the previous logged value for this metric (weekly + monthly for weight/BF/BMI; month-to-month for body sizes). */
export function changeVsPrevious(entries: MeasureEntry[], key: BuiltinKey): MetricChange | null {
  const s = metricSeries(entries, key);
  if (s.length < 2) return s.length === 1 ? null : null;
  const latest = s[s.length - 1];
  const prev = s[s.length - 2];
  return { latest: latest.value, latestDate: latest.date, prev: prev.value, prevDate: prev.date, delta: +(latest.value - prev.value).toFixed(2) };
}

export function latestMonthly(entries: MeasureEntry[]): MeasureEntry | undefined {
  return entries
    .filter((e) => e.kind === "monthly")
    .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))[0];
}

/** Month-to-month change for a body-size field, using the two most recent monthly entries that have it. */
export function monthlyChange(entries: MeasureEntry[], key: BuiltinKey): MetricChange | null {
  const s = metricSeries(entries.filter((e) => e.kind === "monthly"), key);
  if (s.length < 2) return null;
  const latest = s[s.length - 1];
  const prev = s[s.length - 2];
  return { latest: latest.value, latestDate: latest.date, prev: prev.value, prevDate: prev.date, delta: +(latest.value - prev.value).toFixed(2) };
}

export function firstMonthlyWeight(entries: MeasureEntry[]): number | null {
  const s = metricSeries(entries.filter((e) => e.kind === "monthly"), "weightLb");
  return s[0]?.value ?? null;
}

export function lbToDisplay(lb: number, unit: Settings["measureWeightUnit"]): number {
  return unit === "kg" ? +(lb * KG_PER_LB).toFixed(1) : +lb.toFixed(1);
}
export function displayToLb(v: number, unit: Settings["measureWeightUnit"]): number {
  return unit === "kg" ? +(v / KG_PER_LB).toFixed(2) : +v.toFixed(2);
}
export function inToDisplay(inches: number, unit: Settings["measureLengthUnit"]): number {
  return unit === "cm" ? +(inches * CM_PER_IN).toFixed(1) : +inches.toFixed(1);
}
export function displayToIn(v: number, unit: Settings["measureLengthUnit"]): number {
  return unit === "cm" ? +(v / CM_PER_IN).toFixed(2) : +v.toFixed(2);
}

export function weightUnit(s: Settings): string {
  return s.measureWeightUnit;
}
export function lengthUnit(s: Settings): string {
  return s.measureLengthUnit;
}

/** Neutral change label, e.g. "-0.5 in", "+0.4 pts", "+0.2". Includes "since last log, DATE". */
export function formatDelta(delta: number, kind: "weight" | "length" | "bf" | "bmi", settings: Settings): string {
  const sign = delta > 0 ? "+" : "";
  if (kind === "bf") return `${sign}${delta.toFixed(1)} pts`;
  if (kind === "bmi") return `${sign}${delta.toFixed(1)}`;
  if (kind === "weight") return `${sign}${lbToDisplay(delta, settings.measureWeightUnit)} ${settings.measureWeightUnit}`;
  return `${sign}${inToDisplay(delta, settings.measureLengthUnit)} ${settings.measureLengthUnit}`;
}

export function formatValue(value: number, kind: "weight" | "length" | "bf" | "bmi", settings: Settings): string {
  if (kind === "bf") return `${value.toFixed(1)}%`;
  if (kind === "bmi") return value.toFixed(1);
  if (kind === "weight") return `${lbToDisplay(value, settings.measureWeightUnit)} ${settings.measureWeightUnit}`;
  return `${inToDisplay(value, settings.measureLengthUnit)} ${settings.measureLengthUnit}`;
}

export function validateBodyFat(n: number | null | undefined): string | null {
  if (n == null || n === ("" as unknown)) return null;
  if (typeof n !== "number" || !Number.isFinite(n)) return "Enter a number for body fat.";
  if (n < 1 || n > 70) return "Body fat should be between 1 and 70%.";
  return null;
}

export function validateBmi(n: number | null | undefined): string | null {
  if (n == null) return null;
  if (typeof n !== "number" || !Number.isFinite(n)) return "Enter a number for BMI.";
  if (n < 10 || n > 70) return "BMI should be between 10 and 70.";
  return null;
}

export type GoalState = "none" | "above" | "inside" | "below";

export function weightGoalStatus(
  latestLb: number | null,
  startLb: number | null,
  lowLb: number,
  highLb: number,
): { state: GoalState; deltaLb: number; pct: number; toLow: number; toHigh: number } {
  if (latestLb == null) return { state: "none", deltaLb: 0, pct: 0, toLow: 0, toHigh: 0 };
  if (latestLb > highLb) {
    const start = startLb != null ? Math.max(startLb, latestLb) : latestLb;
    const span = Math.max(0.1, start - highLb);
    const done = start - latestLb;
    return { state: "above", deltaLb: +(latestLb - highLb).toFixed(1), pct: Math.max(0, Math.min(100, Math.round((done / span) * 100))), toLow: latestLb - lowLb, toHigh: latestLb - highLb };
  }
  if (latestLb < lowLb) {
    return { state: "below", deltaLb: +(lowLb - latestLb).toFixed(1), pct: 100, toLow: latestLb - lowLb, toHigh: latestLb - highLb };
  }
  return { state: "inside", deltaLb: 0, pct: 100, toLow: latestLb - lowLb, toHigh: latestLb - highLb };
}

export function hasAnyValue(e: Partial<MeasureEntry>): boolean {
  if (BUILTIN.some((b) => typeof e[b.key] === "number")) return true;
  return Object.values(e.custom ?? {}).some((v) => typeof v === "number");
}

export function prettyLogDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
