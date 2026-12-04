"use client";
import { useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { uid } from "@/lib/dates";
import { applySuppGroupLog, groupSuppProgress, groupSupplements, supplementTaken, type SuppGroup } from "@/lib/supplements";
import { Card, CheckBox } from "../ui";
import LogSwitch from "../LogSwitch";

const GROUPS: { id: SuppGroup; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "night", label: "Night" },
];

export default function SupplementsTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const [name, setName] = useState("");
  const [group, setGroup] = useState<SuppGroup>("morning");

  return (
    <div className="space-y-4">
      <LogSwitch date={date} current="supplements" />
      {GROUPS.map((g) => {
        const list = groupSupplements(data, g.id);
        const prog = groupSuppProgress(data, day, g.id);
        return (
          <Card key={g.id} title={g.label} action={<span className="text-xs text-muted" data-testid={`supp-progress-${g.id}`}>{prog.done}/{prog.total} taken</span>}>
            <ul className="space-y-2" data-testid={`supp-group-${g.id}`}>
              {list.map((s) => {
                const done = supplementTaken(day, s.id);
                return (
                  <li key={s.id}>
                    <label className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 ${done ? "border-accent/50 bg-accent/10" : "border-line bg-card-2"}`}>
                      <input
                        type="checkbox"
                        className="peer sr-only"
                        checked={done}
                        data-testid={`supp-${s.id}`}
                        onChange={(e) => updateDay(date, (d) => void (d.supplements[s.id] = e.target.checked))}
                      />
                      <CheckBox checked={done} />
                      <span className="font-medium">{s.name}</span>
                    </label>
                  </li>
                );
              })}
              {!list.length && <li className="text-sm text-muted">No supplements in this group yet.</li>}
            </ul>
            {list.length > 0 && (
              <div className="mt-3">
                {prog.done === prog.total ? (
                  <div className="flex gap-2">
                    <p className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-accent/50 bg-accent/10 text-sm font-semibold text-accent-ink" data-testid={`supp-all-taken-${g.id}`}>
                      All taken
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost min-h-12 flex-1"
                      data-testid={`supp-undo-all-${g.id}`}
                      onClick={() => updateDay(date, (d, all) => void (d.supplements = applySuppGroupLog(all, d, g.id, false)))}
                    >
                      Undo all
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary min-h-12 w-full"
                    data-testid={`supp-log-all-${g.id}`}
                    onClick={() => updateDay(date, (d, all) => void (d.supplements = applySuppGroupLog(all, d, g.id, true)))}
                  >
                    Log all taken
                  </button>
                )}
              </div>
            )}
          </Card>
        );
      })}
      <Card title="Add a supplement">
        <div className="flex gap-2">
          <input className="field" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} data-testid="new-supp-name" />
          <select className="field !w-auto" value={group} onChange={(e) => setGroup(e.target.value as SuppGroup)} aria-label="Group">
            <option value="morning">Morning</option>
            <option value="night">Night</option>
          </select>
        </div>
        <button
          className="btn btn-primary mt-2 min-h-12 w-full"
          data-testid="add-supp"
          onClick={() => {
            const n = name.trim();
            if (!n) return;
            update((d) => void d.supplements.push({ id: uid(), name: n.slice(0, 60), slot: group === "night" ? "evening" : "morning", group, note: "", active: true }));
            setName("");
          }}
        >
          Add
        </button>
      </Card>
    </div>
  );
}
