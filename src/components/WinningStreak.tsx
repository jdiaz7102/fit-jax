"use client";
import { useEffect, useRef } from "react";
import { updateDay, useAppData } from "@/lib/store";
import { todayKey } from "@/lib/dates";
import { activeLifeItems, winningEntries, winningFilled, winningStreak } from "@/lib/life";
import { TrashIcon } from "./Icons";

function AutoGrow({
  value,
  onChange,
  placeholder,
  testId,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  testId: string;
  ariaLabel: string;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 48)}px`;
  }, [value]);
  return (
    <textarea
      ref={ref}
      rows={2}
      data-testid={testId}
      aria-label={ariaLabel}
      className="field min-h-12 w-full resize-none overflow-hidden leading-relaxed"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

/** Winning Streak: one or more paragraph wins for the day, plus the consecutive-day streak. */
export default function WinningStreak({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const winStreak = winningStreak(data, todayKey());
  const winDone = winningFilled(day);
  const item = activeLifeItems(data, date).find((i) => i.id === "l-winning");
  if (!item) return null;
  const notes = winningEntries(day);

  const persist = (next: string[]) =>
    updateDay(date, (d) => {
      d.winningNotes = next;
      if (d.winningNote == null && next[0] != null) d.winningNote = next[0];
      else if (typeof d.winningNote === "string") d.winningNote = next[0] ?? d.winningNote;
      const life = { ...(d.life ?? {}) };
      if (next.some((s) => s.trim())) life[item.id] = true;
      else delete life[item.id];
      d.life = life;
    });

  const setAt = (i: number, value: string) => {
    const next = notes.length ? [...notes] : [""];
    next[i] = value;
    persist(next);
  };
  const add = () => persist((notes.length ? notes : [""]).concat(""));
  const remove = (i: number) => persist(notes.filter((_, j) => j !== i));

  const rows = notes.length ? notes : [""];

  return (
    <div
      data-testid={`life-${item.id}`}
      data-checked={winDone}
      className={`rounded-2xl border px-3 py-2.5 transition-colors ${winDone ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"}`}
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className={`text-[17px] font-semibold leading-tight ${winDone ? "text-fg/80" : ""}`}>{item.label}</span>
        {winStreak > 0 && (
          <span className="shrink-0 text-xs text-muted" data-testid="winning-streak-count">
            {winStreak}-day streak
          </span>
        )}
      </div>
      <div className="space-y-2">
        {rows.map((text, i) => (
          <div key={i} className="flex items-start gap-2">
            <AutoGrow
              value={text}
              onChange={(v) => setAt(i, v)}
              placeholder="Why today was a win"
              testId={i === 0 ? "winning-streak-input" : `winning-streak-input-${i}`}
              ariaLabel={i === 0 ? "Why today was a win" : `Win ${i + 1}`}
            />
            <button
              type="button"
              className="mt-1 grid min-h-11 min-w-11 shrink-0 place-items-center rounded-xl border border-line text-muted"
              aria-label="Delete this win"
              data-testid={i === 0 ? "winning-streak-delete" : `winning-streak-delete-${i}`}
              onClick={() => remove(i)}
            >
              <TrashIcon size={16} />
            </button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost min-h-12 w-full" data-testid="winning-streak-add" onClick={add}>
          Add win
        </button>
      </div>
    </div>
  );
}
