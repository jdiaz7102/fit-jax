"use client";
import Link from "next/link";
import { updateDay, useAppData } from "@/lib/store";
import { morningItemDone } from "@/lib/completion";
import { applyGroupLog, groupCompounds, groupProgress } from "@/lib/peptides";
import { Card, CheckRow, ProgressBar } from "../ui";
import { ChevronRight } from "../Icons";

export default function MorningTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const habits = data.morningHabits.filter((h) => h.active);
  const done = habits.filter((h) => morningItemDone(data, day, date, h.id)).length;
  const pep = groupProgress(data, day, date, "morning");
  const allPep = pep.total > 0 && pep.done === pep.total;

  const logAllMorning = () => updateDay(date, (d, all) => void (d.peptideChecks = applyGroupLog(all, d, "morning", true)));
  const undoAllMorning = () =>
    updateDay(date, (d, all) => {
      if (!groupCompounds(all, "morning").length) d.morning["m-peptides"] = false;
      d.peptideChecks = applyGroupLog(all, d, "morning", false);
    });

  return (
    <div className="space-y-4">
      <Card title="Morning routine" action={<span className="text-sm text-muted" data-testid="morning-count">{done}/{habits.length}</span>}>
        <ProgressBar value={done} max={habits.length || 1} label="Morning routine progress" />
        <div className="mt-4 space-y-2">
          {habits.map((h) => {
            if (h.id === "m-peptides") {
              return (
                <div key={h.id} className="space-y-2">
                  <CheckRow
                    testId={`morning-${h.id}`}
                    checked={morningItemDone(data, day, date, h.id)}
                    onChange={(v) => {
                      // Tick logs all morning peptides. Untick is ignored when items are logged —
                      // use Undo all so a single tap can't wipe individual ticks by accident.
                      if (v) logAllMorning();
                      else if (pep.total === 0) updateDay(date, (d) => void (d.morning["m-peptides"] = false));
                    }}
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
                  {allPep && (
                    <button type="button" className="btn btn-ghost min-h-12 w-full text-sm" data-testid="morning-pep-undo" onClick={undoAllMorning}>
                      Undo all
                    </button>
                  )}
                </div>
              );
            }
            const row = (
              <CheckRow
                key={h.id}
                testId={`morning-${h.id}`}
                checked={!!day?.morning[h.id]}
                onChange={(v) => updateDay(date, (d) => void (d.morning[h.id] = v))}
                label={h.label}
                sub={h.note}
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
