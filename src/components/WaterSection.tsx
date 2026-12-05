"use client";
import { HYDRATION_TIMES, waterCheckLabel } from "@/lib/defaults";
import { updateDay, useAppData } from "@/lib/store";
import { waterGoal, waterOz } from "@/lib/completion";
import { CheckBox, ProgressBar } from "./ui";

export function toggleWaterSlot(date: string, index: number, on: boolean) {
  updateDay(date, (d) => {
    const arr = [...d.servings];
    while (arr.length <= index) arr.push(false);
    arr[index] = on;
    d.servings = arr;
  });
}

/** The 10 timed 10 oz water checklist items. Shared by the home Water section and the Hydration tab. */
export function WaterChecklist({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const oz = data.settings.servingOz;

  return (
    <ul className="space-y-2" data-testid="water-checklist">
      {HYDRATION_TIMES.map((time, i) => {
        const checked = !!day?.servings[i];
        const label = waterCheckLabel(time, oz);
        return (
          <li key={time}>
            <label
              data-testid={`water-slot-${i + 1}`}
              data-checked={checked}
              className={`flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors active:scale-[0.99] ${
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
              <CheckBox checked={checked} />
              <span className={`min-w-0 flex-1 text-[17px] font-semibold leading-tight ${checked ? "text-fg/80" : ""}`}>{label}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}

/** Home-screen Water section: daily ounce total plus the timed checklist. */
export default function WaterSection({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const goal = waterGoal(data, day);
  const total = waterOz(day, data.settings.servingOz);
  const done = HYDRATION_TIMES.filter((_, i) => day?.servings[i]).length;

  return (
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="water-section" aria-labelledby="water-title">
      <div className="mb-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">Water</p>
          <h2 id="water-title" className="font-display text-xl font-extrabold" data-testid="water-section-total">
            {total} of {goal} oz
          </h2>
        </div>
        <p className="shrink-0 text-right text-sm font-semibold" data-testid="water-section-count">
          {done} of {HYDRATION_TIMES.length} done
        </p>
      </div>
      <div className="mb-3">
        <ProgressBar value={total} max={goal} label="Water progress" />
      </div>
      <WaterChecklist date={date} />
    </section>
  );
}
