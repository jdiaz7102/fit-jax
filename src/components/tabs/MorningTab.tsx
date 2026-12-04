"use client";
import { update, useAppData, updateDay } from "@/lib/store";
import { Card, CheckRow, NumberField, ProgressBar } from "../ui";

export default function MorningTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const habits = data.morningHabits.filter((h) => h.active);
  const done = habits.filter((h) => day?.morning[h.id]).length;
  const weight = data.weights[date] ?? null;

  return (
    <div className="space-y-4">
      <Card title="Morning routine" action={<span className="text-sm text-muted" data-testid="morning-count">{done}/{habits.length}</span>}>
        <ProgressBar value={done} max={habits.length || 1} label="Morning routine progress" />
        <div className="mt-4 space-y-2">
          {habits.map((h) => (
            <CheckRow
              key={h.id}
              testId={`morning-${h.id}`}
              checked={!!day?.morning[h.id]}
              onChange={(v) => updateDay(date, (d) => void (d.morning[h.id] = v))}
              label={h.label}
              right={
                h.id === "m-weighin" ? (
                  <span onClick={(e) => e.preventDefault()} className="w-24">
                    <NumberField
                      testId="weighin-input"
                      label="Morning weight in pounds"
                      placeholder="lb"
                      value={weight}
                      onChange={(v) => {
                        update((d) => {
                          if (v == null || !Number.isFinite(v) || v <= 0) delete d.weights[date];
                          else d.weights[date] = v;
                        });
                        if (v != null && v > 0) updateDay(date, (d) => void (d.morning[h.id] = true));
                      }}
                      className="!py-1.5 text-right"
                    />
                  </span>
                ) : undefined
              }
            />
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Edit these items in Settings → Daily habits.</p>
      </Card>
    </div>
  );
}
