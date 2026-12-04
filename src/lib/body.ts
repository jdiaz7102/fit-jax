import type { AppData, Measurements } from "./types";
import { addDays, weekStart } from "./dates";

export function weightSeries(data: AppData): { date: string; lb: number }[] {
  return Object.entries(data.weights)
    .filter(([, v]) => Number.isFinite(v) && v > 0)
    .map(([date, lb]) => ({ date, lb }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function latestWeight(data: AppData, onOrBefore?: string): number | null {
  const s = weightSeries(data).filter((x) => !onOrBefore || x.date <= onOrBefore);
  return s.length ? s[s.length - 1].lb : null;
}

export function goalProgress(start: number, goal: number, current: number | null) {
  if (current == null || start === goal) return { lost: 0, toGo: Math.abs(start - goal), pct: 0 };
  const lost = +(start - current).toFixed(1);
  const toGo = +(current - goal).toFixed(1);
  const pct = Math.max(0, Math.min(100, Math.round(((start - current) / (start - goal)) * 100)));
  return { lost, toGo, pct };
}

export interface PeriodSummary {
  key: string;
  label: string;
  avg: number | null;
  change: number | null; // vs previous period avg
  weighIns: number;
  measurements: Measurements | null;
}

function avg(xs: number[]) {
  return xs.length ? +(xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : null;
}

function latestMeasurementsIn(data: AppData, from: string, to: string): Measurements | null {
  const keys = Object.keys(data.measurements)
    .filter((d) => d >= from && d <= to)
    .sort();
  return keys.length ? data.measurements[keys[keys.length - 1]] : null;
}

export function weeklySummaries(data: AppData, count = 8, today: string): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  let start = weekStart(today);
  const series = weightSeries(data);
  for (let i = 0; i < count; i++) {
    const end = addDays(start, 6);
    const ws = series.filter((x) => x.date >= start && x.date <= end).map((x) => x.lb);
    out.push({ key: start, label: `Week of ${start.slice(5)}`, avg: avg(ws), change: null, weighIns: ws.length, measurements: latestMeasurementsIn(data, start, end) });
    start = addDays(start, -7);
  }
  for (let i = 0; i < out.length - 1; i++) if (out[i].avg != null && out[i + 1].avg != null) out[i].change = +(out[i].avg! - out[i + 1].avg!).toFixed(1);
  return out;
}

export function monthlySummaries(data: AppData, count = 6, today: string): PeriodSummary[] {
  const out: PeriodSummary[] = [];
  const [y0, m0] = today.split("-").map(Number);
  const series = weightSeries(data);
  for (let i = 0; i < count; i++) {
    const d = new Date(y0, m0 - 1 - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const ws = series.filter((x) => x.date.startsWith(key)).map((x) => x.lb);
    out.push({
      key,
      label: d.toLocaleDateString(undefined, { month: "long", year: "numeric" }),
      avg: avg(ws),
      change: null,
      weighIns: ws.length,
      measurements: latestMeasurementsIn(data, `${key}-01`, `${key}-31`),
    });
  }
  for (let i = 0; i < out.length - 1; i++) if (out[i].avg != null && out[i + 1].avg != null) out[i].change = +(out[i].avg! - out[i + 1].avg!).toFixed(1);
  return out;
}
