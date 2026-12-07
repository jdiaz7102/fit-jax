"use client";
import type { ReactNode } from "react";
import { CheckIcon } from "./Icons";

export function Card({ children, className = "", title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`rounded-3xl border border-line bg-card p-4 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)] ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex items-center justify-between gap-2">
          {title && <h3 className="font-display text-lg font-bold uppercase tracking-wider">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function ProgressBar({ value, max = 1, color = "accent", label }: { value: number; max?: number; color?: "accent" | "hot"; label?: string }) {
  const pct = Math.max(0, Math.min(100, max ? (value / max) * 100 : 0));
  return (
    <div className="w-full" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-card-2">
        <div
          className={`h-full rounded-full transition-[width] duration-500 ${color === "accent" ? "bg-gradient-to-r from-hot to-hot-deep" : "bg-hot"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export function Ring({ pct, size = 64, stroke = 7, children }: { pct: number; size?: number; stroke?: number; children?: ReactNode }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const color = pct >= 100 ? "var(--accent-strong)" : pct > 0 ? "var(--hot)" : "var(--line)";
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--card-2)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${(c * Math.min(100, pct)) / 100} ${c}`}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-sm font-bold">{children ?? `${pct}%`}</div>
    </div>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  sub,
  right,
  testId,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  sub?: ReactNode;
  right?: ReactNode;
  testId?: string;
}) {
  return (
    <label
      data-testid={testId}
      className={`flex cursor-pointer select-none items-center gap-3 rounded-2xl border px-3 py-3 transition-colors ${
        checked ? "border-accent/50 bg-accent/10" : "border-line bg-card-2"
      }`}
    >
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <CheckBox checked={checked} />
      <span className="min-w-0 flex-1">
        <span className={`block font-medium ${checked ? "text-fg" : ""}`}>{label}</span>
        {sub && <span className="block text-xs text-muted">{sub}</span>}
      </span>
      {right}
    </label>
  );
}

export function CheckBox({ checked, small, soft }: { checked: boolean; small?: boolean; soft?: boolean }) {
  const s = small ? "h-6 w-6" : "h-7 w-7";
  return (
    <span
      aria-hidden
      className={`life-check grid ${s} shrink-0 place-items-center border-2 transition-all peer-focus-visible:ring-2 peer-focus-visible:ring-accent ${
        soft ? "rounded-full" : "rounded-lg"
      } ${
        checked
          ? soft
            ? "life-check-on border-transparent"
            : "border-accent bg-accent text-on-accent"
          : "border-line bg-transparent text-transparent"
      }`}
    >
      <CheckIcon size={small ? 14 : 16} />
    </span>
  );
}

export function Toggle({ checked, onChange, label, testId }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; testId?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-2" data-testid={testId}>
      <span className="text-sm">{label}</span>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={`relative h-7 w-12 shrink-0 rounded-full transition-colors ${checked ? "bg-accent" : "bg-card-2 border border-line"}`}>
        <span className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${checked ? "left-[22px]" : "left-0.5"}`} />
      </span>
    </label>
  );
}

export function NumberField({
  value,
  onChange,
  placeholder,
  step = "any",
  className = "",
  label,
  testId,
  disabled,
}: {
  disabled?: boolean;
  value: number | null | undefined;
  onChange: (v: number | null) => void;
  placeholder?: string;
  step?: string;
  className?: string;
  label?: string;
  testId?: string;
}) {
  return (
    <input
      aria-label={label ?? placeholder}
      data-testid={testId}
      disabled={disabled}
      className={`field ${className} disabled:opacity-50`}
      type="number"
      inputMode="decimal"
      step={step}
      placeholder={placeholder}
      value={value ?? ""}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === "" ? null : Number(v));
      }}
    />
  );
}

export function Pill({ children, tone = "muted" }: { children: ReactNode; tone?: "accent" | "hot" | "muted" }) {
  const t = tone === "accent" ? "bg-accent/15 text-accent-ink border-accent/30" : tone === "hot" ? "bg-hot/15 text-hot border-hot/30" : "bg-card-2 text-muted border-line";
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${t}`}>{children}</span>;
}

export function PageHeader({ title, sub, right }: { title: ReactNode; sub?: ReactNode; right?: ReactNode }) {
  return (
    <header className="safe-top mb-4 flex items-end justify-between gap-3 px-1">
      <div className="min-w-0">
        <h1 className="font-display text-3xl font-extrabold uppercase italic tracking-wide">{title}</h1>
        {sub && <p className="text-sm text-muted">{sub}</p>}
      </div>
      {right}
    </header>
  );
}
