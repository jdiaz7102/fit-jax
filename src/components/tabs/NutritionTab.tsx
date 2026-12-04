"use client";
import { updateDay, useAppData } from "@/lib/store";
import { emptyDay } from "@/lib/completion";
import type { Meal } from "@/lib/types";
import { Card, CheckBox, Pill, ProgressBar } from "../ui";
import { formatTime } from "@/lib/reminders";

const MEALS: { id: Meal; label: string; optional?: boolean }[] = [
  { id: "breakfast", label: "Breakfast" },
  { id: "lunch", label: "Lunch" },
  { id: "dinner", label: "Dinner" },
  { id: "snack", label: "Snack", optional: true },
];
const MACROS = [
  { id: "protein", label: "Protein" },
  { id: "carbs", label: "Carbs" },
  { id: "fats", label: "Fats" },
] as const;

export default function NutritionTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date] ?? emptyDay();
  const s = data.settings;
  const mainDone = (["breakfast", "lunch", "dinner"] as Meal[]).reduce(
    (n, m) => n + Number(day.meals[m].protein) + Number(day.meals[m].carbs) + Number(day.meals[m].fats),
    0,
  );
  const mealReminder = (m: Meal) => data.reminders.find((r) => r.id === `r-meal-${m}`);

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-card to-card-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">Protein goal</p>
        <p className="font-display text-4xl font-extrabold">
          {s.proteinGoalMinG}–{s.proteinGoalMaxG}
          <span className="text-lg text-muted"> g / day</span>
        </p>
        <p className="mt-1 text-sm text-muted">A general target. No gram, calorie, macro or sugar counting needed — just check what each meal had.</p>
        <div className="mt-3">
          <ProgressBar value={mainDone} max={9} label="Meals progress" />
        </div>
      </Card>
      {MEALS.map((m) => {
        const r = mealReminder(m.id);
        return (
          <Card
            key={m.id}
            title={m.label}
            action={
              <span className="flex items-center gap-2">
                {m.optional && <Pill>Optional</Pill>}
                {r && <span className={`text-xs ${r.enabled && s.mealRemindersEnabled ? "text-accent-ink" : "text-muted"}`}>⏰ {formatTime(r.time)}</span>}
              </span>
            }
          >
            <div className="grid grid-cols-3 gap-2">
              {MACROS.map((x) => {
                const on = day.meals[m.id][x.id];
                return (
                  <label
                    key={x.id}
                    data-testid={`meal-${m.id}-${x.id}`}
                    className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-sm font-semibold ${on ? "border-accent/50 bg-accent/10" : "border-line bg-card-2 text-muted"}`}
                  >
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={on}
                      onChange={(e) => updateDay(date, (d) => void (d.meals[m.id][x.id] = e.target.checked))}
                    />
                    <CheckBox checked={on} small />
                    {x.label}
                  </label>
                );
              })}
            </div>
          </Card>
        );
      })}
      <p className="text-center text-xs text-muted">Meal reminder times are editable in Settings → Meal reminders.</p>
    </div>
  );
}
