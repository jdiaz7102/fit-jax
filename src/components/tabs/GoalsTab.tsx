"use client";
import Link from "next/link";
import { updateDay, useAppData } from "@/lib/store";
import { goalMet, waterOz } from "@/lib/completion";
import { Card, CheckBox, NumberField, ProgressBar } from "../ui";

export default function GoalsTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const s = data.settings;
  const goals = data.goalDefs.filter((g) => g.active);
  const met = goals.filter((g) => goalMet(data, day, g)).length;

  return (
    <div className="space-y-4">
      <Card title="Daily goals" action={<span className="text-sm text-muted" data-testid="goals-count">{met}/{goals.length}</span>}>
        <ProgressBar value={met} max={goals.length || 1} label="Daily goals progress" />
      </Card>
      <div className="space-y-2">
        {goals.map((g) => {
          const ok = goalMet(data, day, g);
          let detail: React.ReactNode = null;
          if (g.kind === "steps")
            detail = (
              <NumberField testId="steps-input" value={day?.steps} placeholder="Steps" label="Steps today" step="1" onChange={(v) => updateDay(date, (d) => void (d.steps = v))} className="!w-28 !py-1.5 text-right" />
            );
          else if (g.kind === "sleep")
            detail = (
              <NumberField testId="sleep-input" value={day?.sleepHours} placeholder="Hours" label="Hours slept" step="0.25" onChange={(v) => updateDay(date, (d) => void (d.sleepHours = v))} className="!w-24 !py-1.5 text-right" />
            );
          else if (g.kind === "water")
            detail = (
              <Link href={`/day/?d=${date}&tab=hydration`} className="text-sm text-accent-ink">
                {waterOz(day, s.servingOz)} oz →
              </Link>
            );
          else if (g.kind === "protein")
            detail = (
              <Link href={`/day/?d=${date}&tab=nutrition`} className="text-sm text-accent-ink">
                Meals →
              </Link>
            );
          else if (g.kind === "creatine")
            detail = (
              <Link href={`/day/?d=${date}&tab=supplements`} className="text-sm text-accent-ink">
                Supplements →
              </Link>
            );
          else if (g.kind === "workout")
            detail = (
              <Link href={`/day/?d=${date}&tab=workouts`} className="text-sm text-accent-ink">
                {day?.workout?.kind === "rest" ? "Rest day" : day?.workout?.status === "completed" ? "Done" : "Workout →"}
              </Link>
            );
          const custom = g.kind === "custom";
          return (
            <label key={g.id} className={`flex items-center gap-3 rounded-2xl border px-3 py-3 ${ok ? "border-accent/50 bg-accent/10" : "border-line bg-card"}`} data-testid={`goal-${g.id}`}>
              {custom ? (
                <input type="checkbox" className="peer sr-only" checked={!!day?.goals[g.id]} onChange={(e) => updateDay(date, (d) => void (d.goals[g.id] = e.target.checked))} />
              ) : null}
              <CheckBox checked={ok} />
              <span className="flex-1 font-medium">{g.label}</span>
              {detail}
            </label>
          );
        })}
      </div>
      <p className="text-center text-xs text-muted">Water, protein-rich meals, creatine and workout goals check themselves off from the other tabs.</p>
    </div>
  );
}
