"use client";
import Link from "next/link";
import { PageHeader, Card, CheckBox } from "@/components/ui";
import { ChevronRight } from "@/components/Icons";
import WordOfWeek from "@/components/WordOfWeek";
import VideoDemo from "@/components/VideoDemo";
import { shortDate, todayKey } from "@/lib/dates";
import { REFLECTION_PROMPTS } from "@/lib/defaults";
import { applyGroupLog, groupCompounds, groupProgress } from "@/lib/peptides";
import { ADDITIONAL_ITEMS, nextUncheckedSlot, RESET_REMINDERS, resetStatus, weekPlan, weekdayName, type PlanItem } from "@/lib/reset";
import { updateDay, useAppData } from "@/lib/store";
import type { Workout } from "@/lib/types";

/** Weekly Schedule: each day is a MORNING and NIGHT numbered checklist, each starting at 1. */
export default function SchedulePage() {
  const data = useAppData()!;
  const today = todayKey();
  const rs = resetStatus(data, today);
  const plan = weekPlan(data, today);
  const todayPlanWd = plan.find((p) => p.date === today)?.weekday;
  const sub =
    rs.state === "active"
      ? `Day ${rs.day} of ${rs.total}`
      : rs.state === "before"
        ? `Starts ${shortDate(data.settings.resetStart)}`
        : "90 Day Reset complete";
  return (
    <div className="space-y-4">
      <PageHeader title="Weekly schedule" sub={sub} />
      <WordOfWeek date={today} />
      <div className="space-y-3" data-testid="week-schedule">
        {plan.map((p) => {
          const date = p.date ?? today;
          const life = data.days[date]?.life ?? {};
          const checks = { ...(data.days[date]?.schedule ?? {}), ...(life["l-dict"] ? { "s-dict": true } : {}), ...(life["l-payday"] ? { "s-payday": true } : {}), ...(life["l-book"] ? { "s-book": true } : {}), ...(life["l-neck"] ? { "s-neck": true } : {}), ...(life["l-foot"] ? { "s-exfoliate": true } : {}), ...(data.days[date]?.run && p.weekday === 5 ? { "s-beach-run": true } : {}) };
          const next = nextUncheckedSlot(p, checks);
          const isToday = p.weekday === todayPlanWd;
          return (
            <Card key={p.weekday} className={isToday ? "ring-2 ring-accent" : ""}>
              <section data-testid={`sched-${p.weekday}`} aria-label={weekdayName(p.weekday)}>
                <h3 className="mb-2 font-display text-lg font-bold uppercase tracking-wider">
                  {weekdayName(p.weekday)}
                  {isToday && <span className="ml-2 text-xs text-accent-ink">Today</span>}
                  {p.date && <span className="ml-2 text-xs font-semibold normal-case tracking-normal text-muted">{shortDate(p.date)}</span>}
                </h3>
                <PlanSection
                  title="Morning"
                  slot="morning"
                  weekday={p.weekday}
                  date={date}
                  items={p.morning}
                  checks={checks}
                  nextIndex={next?.slot === "morning" ? next.index : -1}
                  workout={p.workout}
                />
                <PlanSection
                  title="Night"
                  slot="night"
                  weekday={p.weekday}
                  date={date}
                  items={p.night}
                  checks={checks}
                  nextIndex={next?.slot === "night" ? next.index : -1}
                  workout={null}
                />
                <AdditionalSection weekday={p.weekday} date={date} />
                <div className="mt-3" data-testid={`sched-${p.weekday}-reminders`}>
                  <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-muted">Reminders</p>
                  <ul className="space-y-1 text-[15px]">
                    {RESET_REMINDERS.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </section>
            </Card>
          );
        })}
      </div>
      <Card title="Every day">
        <p className="text-[15px]">
          Pray, pray for others, 1 page of the Bible, Thirty minutes of quiet time / red light mask, stretching, peptides and supplements, water ({data.settings.waterGoalOz} oz),
          protein ({data.settings.proteinGoalMinG} to {data.settings.proteinGoalMaxG} g), meals, foot scrub, red light therapy mask, cold plunge, neck correction,
          Money Workbook, 1 audiobook chapter, 1 physical book chapter, cook or meal prep.
        </p>
        <p className="mt-2 text-sm text-muted">Monthly: Laser facial on day {data.settings.laserDay} of each month.</p>
        <Link href="/" className="mt-3 flex min-h-12 items-center justify-center rounded-2xl border border-line text-[15px] font-semibold">
          Back to Home
        </Link>
      </Card>
    </div>
  );
}

function PlanSection({
  title,
  slot,
  weekday,
  date,
  items,
  checks,
  nextIndex,
  workout,
}: {
  title: string;
  slot: "morning" | "night";
  weekday: number;
  date: string;
  items: PlanItem[];
  checks: Record<string, boolean>;
  nextIndex: number;
  workout: Workout | null;
}) {
  return (
    <div className="mt-3 first:mt-0">
      <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-muted">{title}</p>
      <ol className="space-y-2" data-testid={`sched-${weekday}-${slot}`}>
        {items.map((item, i) => (
          <li key={item.id}>
            <ScheduleRow
              weekday={weekday}
              date={date}
              item={item}
              number={i + 1}
              checked={!!checks[item.id]}
              next={i === nextIndex}
              workout={item.kind === "workout" ? workout : null}
            />
          </li>
        ))}
      </ol>
    </div>
  );
}

function ScheduleRow({
  weekday,
  date,
  item,
  number,
  checked,
  next,
  workout,
}: {
  weekday: number;
  date: string;
  item: PlanItem;
  number: number;
  checked: boolean;
  next: boolean;
  workout: Workout | null;
}) {
  const data = useAppData()!;
  const morningPep = item.id === "s-supps" ? groupProgress(data, data.days[date], date, "morning") : null;
  const nightPep = item.id === "s-night-pep" ? groupProgress(data, data.days[date], date, "night") : null;
  const pep = morningPep ?? nightPep;
  const pepLabel = morningPep ? "morning peptides logged" : nightPep ? "night peptides logged" : "";
  const lifeLinked =
    (item.id === "s-dict" && !!data.days[date]?.life?.["l-dict"]) ||
    (item.id === "s-payday" && !!data.days[date]?.life?.["l-payday"]) ||
    (item.id === "s-book" && !!data.days[date]?.life?.["l-book"]) ||
    (item.id === "s-neck" && !!data.days[date]?.life?.["l-neck"]) ||
    (item.id === "s-exfoliate" && !!data.days[date]?.life?.["l-foot"]) ||
    (item.id === "s-beach-run" && !!data.days[date]?.run);
  const isChecked = checked || lifeLinked;
  const toggle = (v: boolean) =>
    updateDay(date, (d, all) => {
      d.schedule = { ...(d.schedule ?? {}), [item.id]: v };
      if (item.id === "s-dict") d.life = { ...(d.life ?? {}), "l-dict": v };
      if (item.id === "s-payday") d.life = { ...(d.life ?? {}), "l-payday": v };
      if (item.id === "s-book") d.life = { ...(d.life ?? {}), "l-book": v };
      if (item.id === "s-neck") d.life = { ...(d.life ?? {}), "l-neck": v };
      if (item.id === "s-exfoliate") d.life = { ...(d.life ?? {}), "l-foot": v };
      if (item.id === "s-beach-run") {
        if (v) d.run = true;
        else delete d.run;
      }
      if (item.id === "s-supps") {
        if (v) d.peptideChecks = applyGroupLog(all, d, "morning", true);
        else if (!groupCompounds(all, "morning").length) d.morning["m-peptides"] = false;
      }
      if (item.id === "s-night-pep") {
        if (v) d.peptideChecks = applyGroupLog(all, d, "night", true);
      }
    });
  return (
    <div>
      <label
        data-testid={`sched-item-${weekday}-${item.id}`}
        data-checked={isChecked ? "true" : "false"}
        data-next={next ? "true" : "false"}
        className={`flex min-h-12 cursor-pointer select-none items-start gap-3 rounded-2xl border px-3 py-2.5 transition-colors ${
          isChecked ? "border-accent/60 bg-accent/10" : next ? "border-accent bg-accent/15 ring-2 ring-accent" : "border-line bg-card-2"
        }`}
      >
        <input type="checkbox" className="peer sr-only" checked={isChecked} onChange={(e) => toggle(e.target.checked)} />
        <span className="w-6 shrink-0 pt-0.5 text-right text-xs font-bold tabular-nums text-muted" aria-hidden>
          {number}.
        </span>
        <CheckBox checked={isChecked} small />
        <span className="min-w-0 flex-1">
          <span className={`block text-[15px] font-semibold leading-tight ${isChecked ? "text-fg/80" : ""}`}>{item.label}</span>
          {item.sub && <span className="mt-0.5 block text-xs text-muted">{item.sub}</span>}
          {next && !isChecked && <span className="mt-0.5 block text-xs font-semibold text-accent-ink">Up next</span>}
          {pep && pep.total > 0 && (
            <span className="mt-0.5 block text-xs text-muted">
              {pep.done} of {pep.total} {pepLabel}
            </span>
          )}
        </span>
        {(item.id === "s-supps" || item.id === "s-night-pep") && (
          <Link
            href={`/day/?d=${date}&tab=peptides`}
            onClick={(e) => e.stopPropagation()}
            aria-label="Open Peptide Log"
            data-testid={item.id === "s-night-pep" ? `sched-night-pep-link-${weekday}` : `sched-peptides-link-${weekday}`}
            className="shrink-0 self-center text-muted"
          >
            <ChevronRight size={20} />
          </Link>
        )}
        {item.kind === "workout" && (
          <Link
            href={`/day/?d=${date}&tab=workouts`}
            onClick={(e) => e.stopPropagation()}
            aria-label="Log workout"
            data-testid={`sched-workout-link-${weekday}`}
            className="shrink-0 self-center text-sm font-semibold text-accent-ink"
          >
            Log
          </Link>
        )}
      </label>
      {item.kind === "workout" && workout && (
        <details className="mt-1 rounded-2xl border border-line bg-card-2 px-3 py-2" data-testid={`sched-workout-ex-${weekday}`}>
          <summary className="cursor-pointer text-sm font-semibold">Exercises · {workout.name}</summary>
          <ul className="mt-2 space-y-3">
            {workout.exercises.map((ex) => (
              <li key={ex.id} className="border-t border-line pt-2 first:border-t-0 first:pt-0">
                <p className="text-sm font-semibold">
                  {ex.name}
                  <span className="ml-2 text-xs font-normal text-muted">
                    {ex.sets} × {ex.reps}
                  </span>
                </p>
                <VideoDemo workoutId={workout.id} ex={ex} />
              </li>
            ))}
          </ul>
          <Link href={`/day/?d=${date}&tab=workouts`} className="mt-2 flex min-h-12 items-center justify-center rounded-xl border border-line text-sm font-semibold" data-testid={`sched-workout-page-${weekday}`}>
            Open workout to log it
          </Link>
        </details>
      )}
      {item.kind === "reflection" && (
        <ol className="mt-1 list-decimal space-y-1 rounded-2xl border border-line bg-card-2 px-7 py-2 text-sm text-muted" data-testid={`sched-reflection-prompts-${weekday}`}>
          {REFLECTION_PROMPTS.map((q) => (
            <li key={q}>{q}</li>
          ))}
        </ol>
      )}
    </div>
  );
}


function AdditionalSection({ weekday, date }: { weekday: number; date: string }) {
  const data = useAppData()!;
  const logs = data.days[date]?.additional ?? {};
  const setItem = (id: string, patch: { done?: boolean; note?: string }) =>
    updateDay(date, (d) => {
      const cur = d.additional?.[id] ?? {};
      d.additional = {
        ...(d.additional ?? {}),
        [id]: {
          done: patch.done ?? cur.done,
          note: patch.note ?? cur.note,
        },
      };
    });
  return (
    <div className="mt-3" data-testid={`sched-${weekday}-additional`}>
      <hr className="mb-3 border-line" />
      <p className="mb-1.5 text-xs font-bold uppercase tracking-widest text-muted">Additional</p>
      <ul className="space-y-2">
        {ADDITIONAL_ITEMS.map((item) => {
          const log = logs[item.id] ?? {};
          const done = !!log.done;
          return (
            <li
              key={item.id}
              className={`flex min-h-12 items-center gap-3 rounded-2xl border px-3 py-2 ${done ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"}`}
              data-testid={`sched-additional-${weekday}-${item.id}`}
              data-checked={done ? "true" : "false"}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer select-none items-center gap-3">
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={done}
                  onChange={(e) => setItem(item.id, { done: e.target.checked })}
                />
                <CheckBox checked={done} small />
                <span className={`text-[15px] font-semibold ${done ? "text-fg/80" : ""}`}>{item.label}</span>
              </label>
              <input
                className="field !w-36 !py-1.5 text-xs"
                data-testid={`sched-additional-note-${weekday}-${item.id}`}
                placeholder="what & when"
                value={log.note ?? ""}
                onChange={(e) => setItem(item.id, { note: e.target.value })}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
