"use client";
import { useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { uid } from "@/lib/dates";
import { formatTime } from "@/lib/reminders";
import type { Slot } from "@/lib/types";
import { Card, CheckRow, ProgressBar } from "../ui";

const SLOTS: { id: Slot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "afternoon", label: "Afternoon" },
  { id: "evening", label: "Evening" },
];

export default function SupplementsTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const active = data.supplements.filter((s) => s.active);
  const done = active.filter((s) => day?.supplements[s.id]).length;
  const [name, setName] = useState("");
  const [slot, setSlot] = useState<Slot>("morning");

  const history = Object.keys(data.days)
    .filter((d) => d < date)
    .sort()
    .reverse()
    .slice(0, 7);

  return (
    <div className="space-y-4">
      <Card title="Supplements" action={<span className="text-sm text-muted">{done}/{active.length}</span>}>
        <ProgressBar value={done} max={active.length || 1} label="Supplements progress" />
      </Card>
      {SLOTS.map((sl) => {
        const list = active.filter((s) => s.slot === sl.id);
        const r = data.reminders.find((x) => x.id === `r-supp-${sl.id}`);
        return (
          <Card
            key={sl.id}
            title={sl.label}
            action={r && <span className={`text-xs ${r.enabled && data.settings.supplementRemindersEnabled ? "text-accent-ink" : "text-muted"}`}>⏰ {formatTime(r.time)}{r.enabled ? "" : " (off)"}</span>}
          >
            {list.length ? (
              <div className="space-y-2">
                {list.map((s) => (
                  <CheckRow
                    key={s.id}
                    testId={`supp-${s.id}`}
                    checked={!!day?.supplements[s.id]}
                    onChange={(v) => updateDay(date, (d) => void (d.supplements[s.id] = v))}
                    label={s.name}
                    sub={s.note || undefined}
                  />
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted">Nothing scheduled.</p>
            )}
          </Card>
        );
      })}
      <Card title="Add a supplement">
        <div className="flex gap-2">
          <input className="field" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} data-testid="new-supp-name" />
          <select className="field !w-auto" value={slot} onChange={(e) => setSlot(e.target.value as Slot)} aria-label="Time of day">
            {SLOTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <button
          className="btn btn-primary mt-2 w-full"
          data-testid="add-supp"
          onClick={() => {
            const n = name.trim();
            if (!n) return;
            update((d) => void d.supplements.push({ id: uid(), name: n.slice(0, 60), slot, note: "", active: true }));
            setName("");
          }}
        >
          Add
        </button>
        <p className="mt-2 text-xs text-muted">Rename, move or archive supplements in Settings → Supplements.</p>
      </Card>
      <Card title="Recent history">
        {history.length ? (
          <ul className="space-y-1 text-sm">
            {history.map((d) => {
              const n = active.filter((s) => data.days[d].supplements[s.id]).length;
              return (
                <li key={d} className="flex justify-between">
                  <span className="text-muted">{d}</span>
                  <span className={n === active.length && n ? "text-accent-ink" : ""}>
                    {n}/{active.length}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">History builds up automatically each day.</p>
        )}
      </Card>
    </div>
  );
}
