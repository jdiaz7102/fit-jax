"use client";
import { weekStart, todayKey } from "@/lib/dates";
import { update, useAppData } from "@/lib/store";
import { Card } from "./ui";

/** Local-first Word of the week, keyed by Monday. Editable anytime; no notifications. */
export default function WordOfWeek({ date }: { date?: string }) {
  const data = useAppData()!;
  const key = weekStart(date ?? todayKey());
  const entry = data.wordOfWeek[key] ?? { word: "", meaning: "" };
  const set = (patch: { word?: string; meaning?: string }) =>
    update((d) => {
      const cur = d.wordOfWeek[key] ?? { word: "" };
      const next = { word: patch.word ?? cur.word, meaning: patch.meaning ?? cur.meaning ?? "" };
      d.wordOfWeek = { ...d.wordOfWeek, [key]: next };
    });
  return (
    <Card title="Word of the week">
      <div data-testid="word-of-week">
        <label className="block text-sm">
          <span className="sr-only">This week&apos;s word</span>
          <input
            className="field w-full"
            data-testid="wow-word"
            value={entry.word}
            placeholder="Pick this week's word"
            onChange={(e) => set({ word: e.target.value })}
          />
        </label>
        <label className="mt-2 block text-sm">
          <span className="mb-1 block text-xs text-muted">Meaning (optional)</span>
          <input
            className="field w-full"
            data-testid="wow-meaning"
            value={entry.meaning ?? ""}
            placeholder="Meaning (optional)"
            onChange={(e) => set({ meaning: e.target.value })}
          />
        </label>
      </div>
    </Card>
  );
}
