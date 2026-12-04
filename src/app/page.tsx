"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAppData } from "@/lib/store";
import { fromKey, monthGrid, monthLabel, todayKey } from "@/lib/dates";
import { summarizeDay, type DayStatus } from "@/lib/completion";
import { suggestWorkout } from "@/lib/rotation";
import { ChevronLeft, ChevronRight, StarIcon } from "@/components/Icons";
import { LogoMark, Wordmark } from "@/components/Logo";
import { Card, Ring } from "@/components/ui";

const STATUS_CLASS: Record<DayStatus, string> = {
  complete: "bg-accent text-on-accent border-accent",
  partial: "bg-hot/20 text-fg border-hot/70",
  rest: "bg-rest/35 text-fg border-rest",
  empty: "bg-card-2 text-fg border-line",
};

export default function CalendarPage() {
  const data = useAppData()!;
  const today = todayKey();
  const t = fromKey(today);
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const cells = useMemo(() => monthGrid(ym.y, ym.m, data.settings.weekStartsOn), [ym, data.settings.weekStartsOn]);
  const weekdays = data.settings.weekStartsOn === 1 ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];
  const todaySummary = summarizeDay(data, data.days[today], today);
  const todayWorkout = data.days[today]?.workout;
  const suggestion = suggestWorkout(data.workouts, data.days, today);
  const shown = todayWorkout?.kind === "rest" ? null : data.workouts.find((w) => w.id === todayWorkout?.workoutId) ?? suggestion;

  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const monthStats = (() => {
    let complete = 0,
      logged = 0,
      total = 0;
    for (const k of cells) {
      if (!k || k > today) continue;
      const s = summarizeDay(data, data.days[k], k);
      if (s.status !== "empty") {
        logged++;
        total += s.pct;
      }
      if (s.status === "complete") complete++;
    }
    return { complete, avg: logged ? Math.round(total / logged) : 0 };
  })();

  return (
    <div>
      <header className="safe-top mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <LogoMark size={40} />
          <div>
            <Wordmark />
            <p className="-mt-1 text-xs text-muted">Everything fitness. One place.</p>
          </div>
        </div>
      </header>

      <Link href={`/day/?d=${today}`} className="mb-4 block" data-testid="today-card">
        <Card className="flex items-center gap-4 bg-gradient-to-br from-card to-card-2">
          <Ring pct={todaySummary.pct} size={72} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-ink">Today</p>
            <p className="truncate font-display text-xl font-bold">
              {todayWorkout?.kind === "rest" ? "Rest day" : shown ? `${shown.name}: ${shown.focus}` : "No workouts set"}
            </p>
            <p className="text-xs text-muted">
              {todayWorkout?.status === "completed" && todayWorkout.kind === "workout" ? "Workout complete ✓" : todayWorkout?.kind === "rest" ? "Recovery counts." : "Up next in your rotation"}
            </p>
          </div>
          <ChevronRight className="text-muted" />
        </Card>
      </Link>

      <Card>
        <div className="mb-3 flex items-center justify-between">
          <button className="btn btn-ghost h-10 w-10 !p-0" onClick={() => shift(-1)} aria-label="Previous month" data-testid="prev-month">
            <ChevronLeft />
          </button>
          <div className="text-center">
            <h2 className="font-display text-xl font-bold uppercase tracking-wider" data-testid="month-label">
              {monthLabel(ym.y, ym.m)}
            </h2>
            <button className="text-xs font-semibold text-accent-ink" onClick={() => setYm({ y: t.getFullYear(), m: t.getMonth() })}>
              Jump to today
            </button>
          </div>
          <button className="btn btn-ghost h-10 w-10 !p-0" onClick={() => shift(1)} aria-label="Next month" data-testid="next-month">
            <ChevronRight />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-muted">
          {weekdays.map((d, i) => (
            <div key={i}>{d}</div>
          ))}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-1.5" data-testid="calendar-grid">
          {cells.map((k, i) => {
            if (!k) return <div key={i} />;
            const s = summarizeDay(data, data.days[k], k);
            const isToday = k === today;
            const future = k > today;
            return (
              <Link
                key={k}
                href={`/day/?d=${k}`}
                data-testid={isToday ? "day-today" : `day-${k}`}
                data-status={s.status}
                aria-label={`${fromKey(k).toDateString()}, ${s.pct}% complete${isToday ? ", today" : ""}`}
                aria-current={isToday ? "date" : undefined}
                className={`relative flex aspect-[0.86] flex-col items-center justify-center rounded-xl border text-sm font-bold transition-transform active:scale-95 ${
                  STATUS_CLASS[s.status]
                } ${future && s.status === "empty" ? "opacity-50" : ""} ${isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : ""}`}
              >
                <span className={isToday ? "text-accent-ink" : ""} style={isToday && s.status === "complete" ? { color: "var(--on-accent)" } : undefined}>
                  {fromKey(k).getDate()}
                </span>
                {s.status !== "empty" && <span className="text-[9px] font-semibold opacity-85">{s.pct}%</span>}
                {isToday && <span className="absolute -top-1.5 rounded-full bg-accent px-1 text-[8px] font-bold uppercase text-on-accent">Today</span>}
              </Link>
            );
          })}
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted">
          <Legend className="bg-accent" label="Goals complete" />
          <Legend className="bg-hot" label="Partial" />
          <Legend className="bg-rest" label="Rest day" />
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs uppercase tracking-widest text-muted">Days complete</p>
          <p className="font-display text-3xl font-extrabold text-accent-ink">{monthStats.complete}</p>
        </Card>
        <Card>
          <p className="text-xs uppercase tracking-widest text-muted">Avg logged day</p>
          <p className="font-display text-3xl font-extrabold">{monthStats.avg}%</p>
        </Card>
      </div>

      {shown && todayWorkout?.kind !== "rest" && (
        <Card className="mt-4" title="Priority lifts">
          <ul className="flex flex-wrap gap-2">
            {shown.exercises
              .filter((e) => e.priority)
              .map((e) => (
                <li key={e.id} className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-3 py-1 text-sm">
                  <StarIcon size={13} className="text-accent-ink" /> {e.name}
                </li>
              ))}
            {!shown.exercises.some((e) => e.priority) && <li className="text-sm text-muted">No priority lifts today.</li>}
          </ul>
        </Card>
      )}
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2.5 w-2.5 rounded-full ${className}`} />
      {label}
    </span>
  );
}
