"use client";
import { useEffect, useRef, useState } from "react";
import { fromKey, monthLabel, toKey, todayKey } from "@/lib/dates";
import { useAppData } from "@/lib/store";
import { lifeSummary } from "@/lib/life";
import { ChevronLeft, ChevronRight } from "./Icons";
import { Ring } from "./ui";

const DOW = ["S", "M", "T", "W", "T", "F", "S"];

/** Home month strip: pick a day; the checklists below edit that date. */
export default function MonthStrip({
  selected,
  onSelect,
}: {
  selected: string;
  onSelect: (key: string) => void;
}) {
  const data = useAppData()!;
  const today = todayKey();
  const selectedDate = fromKey(selected);
  const [ym, setYm] = useState({ y: selectedDate.getFullYear(), m: selectedDate.getMonth() });
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const d = fromKey(selected);
    setYm({ y: d.getFullYear(), m: d.getMonth() });
  }, [selected]);

  const daysInMonth = new Date(ym.y, ym.m + 1, 0).getDate();
  const keys = Array.from({ length: daysInMonth }, (_, i) => toKey(new Date(ym.y, ym.m, i + 1)));
  const showsToday = keys.includes(today);

  useEffect(() => {
    const el = scroller.current?.querySelector<HTMLElement>("[data-today-pill]");
    el?.scrollIntoView({ inline: "center", block: "nearest", behavior: "auto" });
  }, [ym.y, ym.m, showsToday]);

  const shift = (n: number) =>
    setYm(({ y, m }) => {
      const d = new Date(y, m + n, 1);
      return { y: d.getFullYear(), m: d.getMonth() };
    });

  const backToToday = () => onSelect(today);

  return (
    <section className="space-y-2" data-testid="month-strip" aria-label="Month">
      <div className="flex items-center gap-1">
        <button type="button" className="btn btn-ghost min-h-11 min-w-11 !p-0" onClick={() => shift(-1)} aria-label="Previous month" data-testid="prev-month">
          <ChevronLeft />
        </button>
        <h2 className="min-w-0 flex-1 text-center font-display text-[17px] font-bold tracking-wide" data-testid="month-label">
          {monthLabel(ym.y, ym.m)}
        </h2>
        {selected !== today ? (
          <button type="button" className="shrink-0 rounded-full border border-accent/50 px-3 py-1 text-xs font-semibold text-accent-ink" onClick={backToToday} data-testid="back-to-today">
            Today
          </button>
        ) : null}
        <button type="button" className="btn btn-ghost min-h-11 min-w-11 !p-0" onClick={() => shift(1)} aria-label="Next month" data-testid="next-month">
          <ChevronRight />
        </button>
      </div>
      <div ref={scroller} className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4" data-testid="month-strip-days">
        {keys.map((k) => {
          const d = fromKey(k);
          const wd = d.getDay();
          const isToday = k === today;
          const isSel = k === selected;
          const isPast = k < today;
          const isSat = wd === 6;
          const isFri = wd === 5;
          const isSun = wd === 0;
          const s = lifeSummary(data, data.days[k], k);
          return (
            <button
              key={k}
              type="button"
              onClick={() => onSelect(k)}
              data-testid={isToday ? "day-today" : `day-${k}`}
              data-today-pill={isToday ? "1" : undefined}
              data-status={s.status}
              aria-pressed={isSel}
              aria-current={isToday ? "date" : undefined}
              aria-label={`${d.toDateString()}${isToday ? ", today" : ""}${isSat ? ", rest" : ""}${isFri ? ", morning peptide" : ""}${isSun ? ", weekly dose" : ""}`}
              className={`relative flex w-11 shrink-0 flex-col items-center justify-center rounded-2xl py-1.5 text-center transition-transform active:scale-95 ${
                isToday ? "bg-accent text-on-accent" : isSat ? "bg-card-2 text-muted" : "bg-card-2 text-fg"
              } ${isSel && !isToday ? "ring-2 ring-accent ring-offset-2 ring-offset-bg" : ""}`}
            >
              <span className="text-[10px] font-semibold leading-none">{DOW[wd]}</span>
              {isPast ? (
                <Ring pct={s.pct} size={26} stroke={3}>
                  <span className="text-[11px] font-bold tabular-nums">{d.getDate()}</span>
                </Ring>
              ) : (
                <span className="mt-0.5 text-sm font-bold tabular-nums leading-tight">{d.getDate()}</span>
              )}
              {isSat && <span className="mt-0.5 text-[8px] font-semibold leading-none">rest</span>}
              {isFri && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-violet-400" data-testid={`pep-fri-dot-${k}`} aria-hidden />}
              {isSun && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-amber-400" data-testid={`pep-sun-dot-${k}`} aria-hidden />}
            </button>
          );
        })}
      </div>
      <p className="px-1 text-center text-[11px] leading-snug text-muted" data-testid="month-legend">
        Today is filled · past days show progress · violet Fri morning peptide · amber Sun weekly dose · Sat rest
      </p>
    </section>
  );
}
