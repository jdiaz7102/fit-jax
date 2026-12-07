"use client";
import { updateDay, useAppData } from "@/lib/store";
import { todayKey } from "@/lib/dates";
import { activeLifeItems, winningFilled, winningStreak } from "@/lib/life";

/** Winning Streak: one line on why the day was a win, plus the consecutive-day streak. */
export default function WinningStreak({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const winStreak = winningStreak(data, todayKey());
  const winDone = winningFilled(day);
  const item = activeLifeItems(data, date).find((i) => i.id === "l-winning");
  if (!item) return null;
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
      <input
        type="text"
        data-testid="winning-streak-input"
        aria-label="Why today was a win"
        className="field w-full"
        placeholder="Why today was a win"
        value={day?.winningNote ?? ""}
        onChange={(e) => {
          const value = e.target.value;
          updateDay(date, (d) => {
            d.winningNote = value;
            const life = { ...(d.life ?? {}) };
            if (value.trim()) life[item.id] = true;
            else delete life[item.id];
            d.life = life;
          });
        }}
      />
    </div>
  );
}
