"use client";
import Link from "next/link";
import { updateDay, useAppData } from "@/lib/store";
import { morningItemDone } from "@/lib/completion";
import { groupCompounds, groupProgress } from "@/lib/peptides";
import { Card, CheckRow, ProgressBar } from "../ui";
import { ChevronRight } from "../Icons";

export default function MorningTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const habits = data.morningHabits.filter((h) => h.active);
  const done = habits.filter((h) => morningItemDone(data, day, date, h.id)).length;
  const pep = groupProgress(data, day, date, "morning");

  // Peptides item = the morning group's checklist: ticking it ticks every morning peptide (and vice versa).
  const setPeptides = (v: boolean) =>
    updateDay(date, (d, all) => {
      const morning = groupCompounds(all, "morning");
      if (!morning.length) d.morning["m-peptides"] = v;
      d.peptideChecks = { ...(d.peptideChecks ?? {}) };
      for (const c of morning) d.peptideChecks[c] = v;
    });

  return (
    <div className="space-y-4">
      <Card title="Morning routine" action={<span className="text-sm text-muted" data-testid="morning-count">{done}/{habits.length}</span>}>
        <ProgressBar value={done} max={habits.length || 1} label="Morning routine progress" />
        <div className="mt-4 space-y-2">
          {habits.map((h) => {
            if (h.id === "m-peptides") {
              return (
                <CheckRow
                  key={h.id}
                  testId={`morning-${h.id}`}
                  checked={morningItemDone(data, day, date, h.id)}
                  onChange={setPeptides}
                  label={h.label}
                  sub={pep.total ? `${pep.done} of ${pep.total} morning peptides logged` : undefined}
                  right={
                    <Link
                      href={`/day/?d=${date}&tab=peptides`}
                      onClick={(e) => e.stopPropagation()}
                      aria-label="Open Peptide Log"
                      data-testid="morning-peptides-link"
                      className="text-muted"
                    >
                      <ChevronRight size={20} />
                    </Link>
                  }
                />
              );
            }
            const row = (
              <CheckRow
                key={h.id}
                testId={`morning-${h.id}`}
                checked={!!day?.morning[h.id]}
                onChange={(v) => updateDay(date, (d) => void (d.morning[h.id] = v))}
                label={h.label}
              />
            );
            if (h.id !== "m-selfimage") return row;
            return (
              <div key={h.id} className="space-y-1.5">
                {row}
                <input
                  className="field !py-1.5 text-sm"
                  data-testid="selfimage-note"
                  maxLength={140}
                  placeholder="Optional note"
                  aria-label="Self-image note"
                  value={day?.selfImageNote ?? ""}
                  onChange={(e) => updateDay(date, (d) => void (d.selfImageNote = e.target.value))}
                />
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Edit these items in Settings → Daily habits.</p>
      </Card>
    </div>
  );
}
