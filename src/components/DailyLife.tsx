"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { updateDay, useAppData } from "@/lib/store";
import { prettyDate, todayKey } from "@/lib/dates";
import {
  activeLifeItems,
  lifeStreak,
  lifeSummary,
} from "@/lib/life";
import { suggestWorkout } from "@/lib/rotation";
import { CheckBox } from "./ui";
import { ChevronRight, DumbbellIcon, LockIcon } from "./Icons";
import WorkoutNotes from "./WorkoutNotes";
import PeptideCheckin from "./PeptideCheckin";
import { PEPTIDE_SUPPS_ID } from "@/lib/peptideSchedule";
import type { LifeItem } from "@/lib/types";

import Link from "next/link";
import { peptideDaySummary } from "@/lib/peptides";
import { supplementDaySummary } from "@/lib/supplements";
import { resetStatus } from "@/lib/reset";
import { LIFE_GROUPS, REFLECTION_PROMPTS } from "@/lib/defaults";

function Row({
  checked,
  onChange,
  label,
  sub,
  testId,
  privateItem,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  sub?: string;
  testId: string;
  privateItem?: boolean;
}) {
  return (
    <label
      data-testid={testId}
      data-checked={checked}
      className={`flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors active:scale-[0.99] ${
        checked ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
      }`}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <CheckBox checked={checked} />
      <span className="min-w-0 flex-1">
        <span
          className={`flex items-center gap-1.5 text-[17px] font-semibold leading-tight ${checked ? "text-fg/80" : ""}`}
        >
          {label}
          {privateItem && (
            <span
              role="img"
              aria-label="Private, only on this device"
              data-testid="private-lock"
            >
              <LockIcon size={14} />
            </span>
          )}
        </span>
        {sub && <span className="mt-0.5 block text-xs text-muted">{sub}</span>}
      </span>
    </label>
  );
}

/** The Daily Life checklist for one date: one tap per item, right on the home screen. */
export default function DailyLife({ date }: { date: string }) {
  const data = useAppData()!;
  const router = useRouter();
  const today = todayKey();
  const isToday = date === today;
  const day = data.days[date];
  const sum = lifeSummary(data, day, date);
  const streak = lifeStreak(data, today);
  const [notesOpen, setNotesOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState<Record<string, boolean>>({});
  const setLife = (id: string, v: boolean) =>
    updateDay(date, (d) => void (d.life = { ...(d.life ?? {}), [id]: v }));

  const session = day?.workout;
  const sessionWorkout =
    session?.kind === "workout"
      ? data.workouts.find((w) => w.id === session.workoutId)
      : undefined;
  const next = sessionWorkout ?? suggestWorkout(data.workouts, data.days, date);
  const openWorkout = () => {
    if (!session && next) {
      updateDay(
        date,
        (d) =>
          void (d.workout = {
            kind: "workout",
            workoutId: next.id,
            status: "in_progress",
            sets: d.workout?.sets ?? {},
          }),
      );
    }
    router.push(`/day/?d=${date}&tab=workouts`);
  };
  const [workoutTitle, workoutSub] =
    session?.kind === "rest"
      ? ["Rest day", "Open workout"]
      : session?.status === "completed" && sessionWorkout
        ? ["Workout done ✓", `${sessionWorkout.name} · ${sessionWorkout.focus}`]
        : session && sessionWorkout
          ? [
              "Continue workout",
              `${sessionWorkout.name} · ${sessionWorkout.focus}`,
            ]
          : next
            ? [
                `Start ${isToday ? "today's " : ""}workout`,
                `${next.name} · ${next.focus}`,
              ]
            : ["Open workouts", ""];

  const rs = resetStatus(data, date);
  const note = day?.workoutNote;

  const homeGroups = LIFE_GROUPS.filter((g) => g.home !== false);
  const groupIds = new Set(homeGroups.map((g) => g.id));
  const tabGroupIds = new Set(LIFE_GROUPS.filter((g) => g.home === false).map((g) => g.id));
  const visibleItems = activeLifeItems(data, date).filter(
    (item) =>
      item.id !== "l-book" &&
      item.id !== "l-neck" &&
      item.id !== "l-foot" &&
      item.id !== "l-winning" &&
      !(item.group && tabGroupIds.has(item.group)),
  );
  const renderRow = (item: LifeItem) =>
    item.id === PEPTIDE_SUPPS_ID ? (
      <PeptideCheckin key={item.id} date={date} day={day} />
    ) : (
      <div key={item.id} className="space-y-2">
        {item.id === "l-gym" ? (
          <div
            data-testid="life-l-gym"
            data-checked={!!(day?.gymDone || day?.runDone || day?.life?.["l-gym"])}
            className={`rounded-2xl border px-3 py-2.5 ${day?.gymDone || day?.runDone || day?.life?.["l-gym"] ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"}`}
          >
            <span className="block text-[17px] font-semibold leading-tight">Gym</span>
          </div>
        ) : (
          <Row
            testId={`life-${item.id}`}
            label={item.checkin ? "Monday check-in" : item.label}
            sub={item.note}
            checked={!!day?.life?.[item.id]}
            onChange={(v) => setLife(item.id, v)}
            privateItem={item.private}
          />
        )}
        {item.id === "l-running" && (
          <input
            type="text"
            data-testid="running-note"
            aria-label="What did you run today?"
            className="field w-full"
            placeholder="What did you run today?"
            value={day?.runningNote ?? ""}
            onChange={(e) => updateDay(date, (d) => void (d.runningNote = e.target.value))}
          />
        )}
        {item.id === "l-selfimage" && (
          <textarea
            data-testid="selfimage-text"
            aria-label="Self image write-in"
            className="field min-h-24 w-full leading-relaxed"
            placeholder="How do you see yourself today?"
            value={day?.selfImageText ?? ""}
            onChange={(e) =>
              updateDay(date, (d) => void (d.selfImageText = e.target.value))
            }
          />
        )}
        {item.id === "l-reflect" && (
          <div
            className="rounded-2xl border border-line bg-card-2 p-3"
            data-testid="reflection"
          >
            <ul className="mb-2 list-disc space-y-0.5 pl-5 text-sm">
              {REFLECTION_PROMPTS.map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
            <textarea
              data-testid="reflection-text"
              aria-label="Weekly reflection (journal entry)"
              className="field min-h-32 leading-relaxed"
              placeholder="Write your reflection. Saved in this day's notes."
              value={day?.notes ?? ""}
              onChange={(e) =>
                updateDay(date, (d) => void (d.notes = e.target.value))
              }
            />
          </div>
        )}
        {item.id === "l-gym" && (
          <>
            <div className="grid grid-cols-2 gap-2" data-testid="gym-choices">
              {[
                { key: "gym" as const, label: "Gym", on: !!day?.gymDone, testId: "gym-done-check" },
                { key: "run" as const, label: "Running", on: !!day?.runDone, testId: "gym-run-check" },
              ].map((c) => (
                <label
                  key={c.key}
                  data-testid={c.testId}
                  data-checked={c.on}
                  className={`flex min-h-12 cursor-pointer select-none items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm font-semibold ${
                    c.on ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={c.on}
                    onChange={(e) => {
                      const on = e.target.checked;
                      updateDay(date, (d) => {
                        if (c.key === "gym") d.gymDone = on;
                        else {
                          d.runDone = on;
                          if (on) d.run = true;
                          else delete d.run;
                        }
                        const life = { ...(d.life ?? {}) };
                        if (d.gymDone || d.runDone) life["l-gym"] = true;
                        else delete life["l-gym"];
                        d.life = life;
                      });
                    }}
                  />
                  <CheckBox checked={c.on} />
                  {c.label}
                </label>
              ))}
            </div>
            <button
              onClick={openWorkout}
              data-testid="start-today-workout"
              className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-hot to-hot-deep px-4 py-2.5 text-left font-semibold text-white shadow-lg shadow-hot/20 active:scale-[0.99]"
            >
              <DumbbellIcon size={20} />
              <span className="min-w-0 flex-1">
                <span className="block leading-tight">{workoutTitle}</span>
                {workoutSub && (
                  <span className="block truncate text-sm font-medium text-white/85">
                    {workoutSub}
                  </span>
                )}
              </span>
              <ChevronRight size={18} />
            </button>
            <div className="">
              {notesOpen ? (
                <WorkoutNotes date={date} autoFocus id="home-workout-notes" />
              ) : (
                <button
                  onClick={() => setNotesOpen(true)}
                  data-testid="open-notes"
                  className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-line px-4 py-2.5 text-left text-sm"
                >
                  <span className="font-semibold text-accent-ink">Notes</span>
                  <span
                    className="min-w-0 flex-1 truncate text-muted"
                    data-testid="home-workout-note"
                  >
                    {note ? `Workout note: ${note}` : "Add a workout note"}
                  </span>
                </button>
              )}
              {notesOpen && (
                <button
                  className="mt-2 w-full py-2 text-sm text-muted"
                  onClick={() => setNotesOpen(false)}
                >
                  Done
                </button>
              )}
            </div>
          </>
        )}
      </div>
    );

  return (
    <section
      className="rounded-3xl border border-line bg-card p-4"
      data-testid="daily-life"
      aria-labelledby="dl-title"
    >
      <div className="mb-3 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-x-2 text-xs font-bold uppercase tracking-widest text-accent-ink">
            <span>{isToday ? "Today" : "Daily Life"}</span>
            <Link
              href="/schedule/"
              data-testid="reset-day"
              className="rounded-full border border-accent/50 px-2 py-0.5 text-[11px] normal-case tracking-normal"
            >
              {rs.state === "active"
                ? `Day ${rs.day} of ${rs.total}`
                : rs.state === "before"
                  ? `90 Day Reset starts in ${rs.daysUntil} ${rs.daysUntil === 1 ? "day" : "days"}`
                  : "90 Day Reset complete"}
            </Link>
          </p>
          <h2
            id="dl-title"
            className="truncate font-display text-2xl font-extrabold"
            data-testid="dl-date"
          >
            {prettyDate(date)}
          </h2>
        </div>
        <div className="shrink-0 text-right">
          <p
            className="text-xs font-bold uppercase tracking-widest text-accent-ink"
            data-testid="reset-title"
          >
            90 Day Reset
          </p>
          <p className="text-sm font-semibold" data-testid="dl-count">
            {sum.done} of {sum.total} done
          </p>
        </div>
      </div>
      <div
        className="mb-3 h-2 overflow-hidden rounded-full bg-card-2"
        role="progressbar"
        aria-valuenow={sum.pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Daily Life progress"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-hot to-hot-deep transition-all"
          style={{ width: `${sum.pct}%` }}
        />
      </div>
      {streak > 0 && (
        <p className="-mt-1 mb-3 text-xs text-muted" data-testid="dl-streak">
          🔥 {streak}-day streak
        </p>
      )}

      <div className="space-y-2" data-testid="dl-list">
        {(() => {
          const seen = new Set<string>();
          const nodes: ReactNode[] = [];
          for (const item of visibleItems) {
            if (item.group && groupIds.has(item.group)) {
              if (seen.has(item.group)) continue;
              seen.add(item.group);
              const meta = LIFE_GROUPS.find((g) => g.id === item.group)!;
              const members = visibleItems.filter((i) => i.group === item.group);
              const done = members.filter((i) => !!day?.life?.[i.id]).length;
              const open = !!groupOpen[item.group];
              nodes.push(
                <div key={item.group} className="rounded-2xl border border-line bg-card-2" data-testid={`life-group-${item.group}`}>
                  <button
                    type="button"
                    onClick={() => setGroupOpen((s) => ({ ...s, [item.group!]: !s[item.group!] }))}
                    aria-expanded={open}
                    aria-controls={`life-group-panel-${item.group}`}
                    data-testid={`life-group-toggle-${item.group}`}
                    className="flex min-h-14 w-full items-center gap-3 px-3 py-2.5 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold leading-tight">{meta.label}</span>
                      <span className="mt-0.5 block text-xs text-muted" data-testid={`life-group-count-${item.group}`}>
                        {done} of {members.length} done
                      </span>
                    </span>
                    <ChevronRight size={20} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
                  </button>
                  {open && (
                    <div id={`life-group-panel-${item.group}`} className="space-y-2 px-2 pb-2" data-testid={`life-group-panel-${item.group}`}>
                      {members.map(renderRow)}
                    </div>
                  )}
                </div>,
              );
            } else {
              nodes.push(renderRow(item));
            }
          }
          return nodes;
        })()}
      </div>

      {(() => {
        const pep = peptideDaySummary(data, day, date);
        const supp = supplementDaySummary(data, day);
        if (!pep.any && !pep.total && !supp.any && !supp.total) return null;
        return (
          <div className="mt-3 space-y-2">
            {pep.total > 0 && (
              <Link
                href={`/day/?d=${date}&tab=peptides`}
                className="block rounded-2xl border border-line px-3 py-2.5 text-sm"
                data-testid="pep-day-summary"
              >
                <span className="font-semibold">Peptides</span>
                <span className="text-muted">
                  {" "}
                  · {pep.done} of {pep.total} logged
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Morning {pep.morning.done}/{pep.morning.total} · Night{" "}
                  {pep.night.done}/{pep.night.total}
                  {pep.taken.length ? ` · ${pep.taken.join(", ")}` : ""}
                </span>
              </Link>
            )}
            {supp.total > 0 && (
              <Link
                href={`/day/?d=${date}&tab=supplements`}
                className="block rounded-2xl border border-line px-3 py-2.5 text-sm"
                data-testid="supp-day-summary"
              >
                <span className="font-semibold">Supplements</span>
                <span className="text-muted">
                  {" "}
                  · {supp.done} of {supp.total} taken
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Morning {supp.morning.done}/{supp.morning.total} · Night{" "}
                  {supp.night.done}/{supp.night.total}
                  {supp.taken.length ? ` · ${supp.taken.join(", ")}` : ""}
                </span>
              </Link>
            )}
          </div>
        );
      })()}
    </section>
  );
}
