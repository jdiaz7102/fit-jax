"use client";
import type { MeasureKind } from "@/lib/types";

/** Minimal cyan SVG trend line. Optional shaded goal band in stored (raw) units. */
export default function MeasureTrend({
  points,
  label,
  band,
}: {
  points: { date: string; value: number; kind?: MeasureKind }[];
  label: string;
  band?: { low: number; high: number };
}) {
  if (points.length < 1) return null;
  const W = 340, H = 72, P = 8;
  const vs = points.map((p) => p.value);
  let min = Math.min(...vs);
  let max = Math.max(...vs);
  if (band) {
    min = Math.min(min, band.low);
    max = Math.max(max, band.high);
  }
  const pad = min === max ? 1 : (max - min) * 0.15;
  min -= pad;
  max += pad;
  const x = (i: number) => (points.length === 1 ? W / 2 : P + (i * (W - P * 2)) / (points.length - 1));
  const y = (v: number) => 6 + ((max - v) * (H - 16)) / (max - min || 1);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
  const yLow = band ? y(band.low) : 0;
  const yHigh = band ? y(band.high) : 0;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 w-full" role="img" aria-label={label} data-testid="measure-trend">
      {band && <rect x={P} y={yHigh} width={W - P * 2} height={Math.max(2, yLow - yHigh)} fill="var(--accent)" opacity="0.18" />}
      {points.length > 1 && <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />}
      {points.map((p, i) => (
        <circle key={p.date + i} cx={x(i)} cy={y(p.value)} r="2.6" fill="var(--accent)" />
      ))}
    </svg>
  );
}
