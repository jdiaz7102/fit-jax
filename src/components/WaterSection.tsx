"use client";
import { useState } from "react";
import { HYDRATION_TIMES, LEMON_WATER_TIME, waterCheckLabel, waterCheckTimeLabel } from "@/lib/defaults";
import { updateDay, useAppData } from "@/lib/store";
import { waterOz } from "@/lib/completion";
import { CheckBox, ProgressBar } from "./ui";
import { ChevronRight } from "./Icons";

export function toggleWaterSlot(date: string, index: number, on: boolean) {
  updateDay(date, (d) => {
    const arr = [...d.servings];
    while (arr.length <= index) arr.push(false);
    arr[index] = on;
    d.servings = arr;
  });
}

/** The 10 timed 10 oz water checklist items in a compact 2-column grid. */
export function WaterChecklist({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const oz = data.settings.servingOz;

  return (
    <ul className="grid grid-cols-2 gap-2" data-testid="water-checklist">
      {HYDRATION_TIMES.map((time, i) => {
        const checked = !!day?.servings[i];
        const clock = waterCheckTimeLabel(time);
        const label = waterCheckLabel(time, oz);
        return (
          <li key={time}>
            <label
              data-testid={`water-slot-${i + 1}`}
              data-checked={checked}
              className={`flex min-h-12 cursor-pointer select-none items-center gap-2 rounded-2xl border px-2.5 py-2 transition-colors active:scale-[0.99] ${
                checked ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
              }`}
            >
              <input
                type="checkbox"
                className="peer sr-only"
                checked={checked}
                aria-label={label}
                onChange={(e) => toggleWaterSlot(date, i, e.target.checked)}
              />
              <CheckBox checked={checked} small />
              <span className="min-w-0 flex-1 leading-tight">
                <span className={`block font-display text-base font-extrabold ${checked ? "text-fg/80" : ""}`}>{clock}</span>
                <span className="block text-xs text-muted">{oz} oz{time === LEMON_WATER_TIME ? " + 🍋 lemon" : ""}</span>
              </span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Home-screen Water section: collapsed by default.
 * The header is a full-width toggle showing the running total out of 100 oz (10 × 10 oz slots, plus extras).
 */
export default function WaterSection({ date, defaultOpen = false }: { date: string; defaultOpen?: boolean }) {
  const data = useAppData()!;
  const day = data.days[date];
  const oz = data.settings.servingOz || 10;
  const total = waterOz(day, oz);
  const cap = HYDRATION_TIMES.length * oz;
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="rounded-3xl border border-line bg-card p-2" data-testid="water-section" aria-labelledby="water-title">
      <button
        type="button"
        className="flex min-h-12 w-full flex-col justify-center rounded-2xl px-2 py-2 text-left active:scale-[0.99]"
        aria-expanded={open}
        aria-controls="water-panel"
        data-testid="water-toggle"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="flex items-center gap-3">
          <span className="min-w-0 flex-1">
            <span id="water-title" className="block text-xs font-bold uppercase tracking-widest text-accent-ink">
              Water
            </span>
            <span className="font-display text-xl font-extrabold" data-testid="water-section-total">
              {total}/{cap} oz
            </span>
          </span>
          <ChevronRight size={20} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
        </span>
        <span className="mt-2 block">
          <ProgressBar value={total} max={cap} label="Water progress" />
        </span>
      </button>
      {open && (
        <div id="water-panel" className="px-2 pb-2 pt-1" data-testid="water-panel">
          <WaterChecklist date={date} />
        </div>
      )}
    </section>
  );
}
