"use client";
import { updateDay, useAppData } from "@/lib/store";
import { Card } from "../ui";

export default function NotesTab({ date }: { date: string }) {
  const data = useAppData()!;
  const notes = data.days[date]?.notes ?? "";
  return (
    <Card title="Personal notes" action={<span className="text-xs text-muted">Saved automatically</span>}>
      <textarea
        data-testid="notes"
        className="field min-h-[50dvh] leading-relaxed"
        placeholder="How did today feel? Energy, sleep, cravings, wins…"
        value={notes}
        onChange={(e) => updateDay(date, (d) => void (d.notes = e.target.value))}
      />
    </Card>
  );
}
