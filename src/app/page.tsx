"use client";
import { useMemo, useRef, useState } from "react";
import { useAppData } from "@/lib/store";
import { fromKey, monthGrid, monthLabel, todayKey } from "@/lib/dates";
import type { DayStatus } from "@/lib/completion";
import { isRunDay, laserDate, laserDoneOn, lifeSummary } from "@/lib/life";
import { ChevronLeft, ChevronRight } from "@/components/Icons";
import { LogoMark, Wordmark } from "@/components/Logo";
import DailyLife from "@/components/DailyLife";
import ResetCard from "@/components/ResetCard";
import { resetMilestone } from "@/lib/reset";
import DailyGoals from "@/components/DailyGoals";
import MeasuresCard from "@/components/MeasuresCard";
import OneTimeTodos from "@/components/OneTimeTodos";
import WordOfWeek from "@/components/WordOfWeek";
import { anyPeptideLogged } from "@/lib/peptides";
import { anySupplementTaken } from "@/lib/supplements";

const STATUS_CLASS: Record<DayStatus, string> = {
  complete: "bg-accent text-on-accent border-accent",
  partial: "bg-hot/20 text-fg border-hot/70",
  rest: "bg-rest/35 text-fg border-rest",
  empty: "bg-card-2 text-fg border-line",
};

/** Home: the calendar + the Daily Life checklist for the selected day (today by default). */
export default function HomePage() {
  const data = useAppData()!;
  const today = todayKey();
  const t = fromKey(today);
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const [selected, setSelected] = useState(today);
  const listRef = useRef<HTMLDivElement>(null);
  const cells = useMemo(() => monthGrid(ym.y, ym.m, data.settings.weekStartsOn), [ym, data.settings.weekStartsOn]);
  const weekdays = data.settings.weekStartsOn === 1 ? ["M", "T", "W", "T", "F", "S", "S"] : ["S", "M", "T", "W", "T", "F", "S"];

  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });
  const pick = (k: string) => {
    setSelected(k);
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const backToToday = () => {
    setSelected(today);
    setYm({ y: t.getFullYear(), m: t.getMonth() });
  };

  return (
    <div className="space-y-4">
      <header className="safe-top flex items-center gap-2.5 pt-1">
        <LogoMark size={32} />
        <Wordmark className="!text-xl" />
      </header>

      <section className="rounded-3xl border border-line bg-card p-3" aria-label="Calendar">
        <div className="mb-2 flex items-center justify-between">
          <button className="btn btn-ghost min-h-12 min-w-12 !p-0" onClick={() => shift(-1)} aria-label="Previous month" data-testid="prev-month">
            <ChevronLeft />
          </button>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider" data-testid="month-label">
            {monthLabel(ym.y, ym.m)}
          </h2>
          <button className="btn btn-ghost min-h-12 min-w-12 !p-0" onClick={() => shift(1)} aria-label="Next month" data-testid="next-month">
            <ChevronRight />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted">
          {weekdays.map((d, i) => (
            <div key={i}>{d}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1" data-testid="calendar-grid">
          {cells.map((k, i) => {
            if (!k) return <div key={i} />;
            const s = lifeSummary(data, data.days[k], k);
            const isToday = k === today;
            const isSel = k === selected;
            const future = k > today;
            const runSched = isRunDay(data, k);
            const ran = !!data.days[k]?.run;
            const laser = laserDate(data, k) === k;
            const pep = anyPeptideLogged(data, data.days[k], k);
            const supp = anySupplementTaken(data, data.days[k]);
            const laserDone = laserDoneOn(data, k) === k;
            const ms = resetMilestone(data, k);
            return (
              <button
                key={k}
                onClick={() => pick(k)}
                data-testid={isToday ? "day-today" : `day-${k}`}
                data-status={s.status}
                aria-pressed={isSel}
                aria-label={`${fromKey(k).toDateString()}, ${s.done} of ${s.total} done${isToday ? ", today" : ""}${runSched ? ", run day" : ""}${laser ? ", laser facial" : ""}${ms ? `, Day ${ms} check-in` : ""}${pep ? ", Peptides logged" : ""}${supp ? ", Supplements taken" : ""}`}
                aria-current={isToday ? "date" : undefined}
                className={`relative flex min-h-12 flex-col items-center justify-center rounded-xl border text-sm font-bold transition-transform active:scale-95 ${STATUS_CLASS[s.status]} ${
                  future && s.status === "empty" ? "opacity-60" : ""
                } ${isSel ? "ring-2 ring-accent ring-offset-2 ring-offset-card" : ""}`}
              >
                <span className={isToday && s.status !== "complete" ? "text-accent-ink" : ""}>{fromKey(k).getDate()}</span>
                {(runSched || ran || laser || pep || supp) && (
                  <span className="absolute bottom-1 flex gap-0.5" aria-hidden>
                    {(runSched || ran) && <span data-testid={`run-mark-${k}`} className={`h-1.5 w-1.5 rounded-full border ${ran ? "border-current bg-current" : "border-current opacity-70"}`} />}
                    {laser && <span data-testid={`laser-mark-${k}`} className={`h-1.5 w-1.5 rotate-45 ${laserDone ? "bg-current" : "border border-current"}`} />}
                    {pep && <span data-testid={`pep-mark-${k}`} className={`h-1.5 w-1.5 rounded-full ${s.status === "complete" ? "bg-on-accent" : "bg-accent"}`} />}
                    {supp && <span data-testid={`supp-mark-${k}`} className={`h-1.5 w-1.5 ${s.status === "complete" ? "bg-on-accent" : "bg-accent"}`} />}
                  </span>
                )}
                {ms && (
                  <span data-testid={`reset-mark-${k}`} className="absolute right-0.5 top-0.5 text-[9px] font-extrabold leading-none text-accent-ink" aria-hidden>
                    D{ms}
                  </span>
                )}
                {isToday && <span className="absolute -top-1.5 rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none text-on-accent">Today</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-muted">
          <Legend className="rounded-full bg-accent" label="All done" />
          <Legend className="rounded-full bg-hot" label="Some done" />
          <Legend className="rounded-full border border-muted" label="Run day" />
          <Legend className="rotate-45 border border-muted" label="Laser facial" />
          <Legend className="rounded-full bg-accent" label="Peptides logged" />
          <Legend className="bg-accent" label="Supplements" />
          <span className="flex items-center gap-1.5">
            <span className="text-[9px] font-extrabold leading-none text-accent-ink">D30</span>
            90 Day check-in
          </span>
        </div>
      </section>

      <div ref={listRef} className="scroll-mt-4">
        {selected !== today && (
          <button className="mb-2 min-h-12 w-full rounded-2xl border border-accent/50 text-sm font-semibold text-accent-ink" onClick={backToToday} data-testid="back-to-today">
            ← Back to today
          </button>
        )}
        <DailyLife date={selected} />
        <div className="mt-4">
          <WordOfWeek date={selected} />
        </div>
        <div className="mt-4">
          <OneTimeTodos />
        </div>
        <div className="mt-4">
          <ResetCard date={selected} />
        </div>
        <div className="mt-4 space-y-4">
          <MeasuresCard date={selected} />
          <DailyGoals date={selected} />
        </div>
      </div>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-2 w-2 ${className}`} />
      {label}
    </span>
  );
}
