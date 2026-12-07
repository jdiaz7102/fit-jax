"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateDay, useAppData } from "@/lib/store";
import { prettyDate, todayKey } from "@/lib/dates";
import {
  activeLifeItems,
  isRunDay,
  lifeStreak,
  lifeSummary,
  runsThisWeek,
  winningFilled,
  winningStreak,
} from "@/lib/life";
import { suggestWorkout } from "@/lib/rotation";
import { CheckBox } from "./ui";
import { ChevronRight, DumbbellIcon, LockIcon } from "./Icons";
import WorkoutNotes from "./WorkoutNotes";
import PeptideCheckin from "./PeptideCheckin";
import { PEPTIDE_SUPPS_ID } from "@/lib/peptideSchedule";
import Link from "next/link";
import { peptideDaySummary } from "@/lib/peptides";
import { supplementDaySummary } from "@/lib/supplements";
import { resetMilestone, resetStatus } from "@/lib/reset";
import { REFLECTION_PROMPTS } from "@/lib/defaults";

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
  const winStreak = winningStreak(data, today);
  const winDone = winningFilled(day);
  const [notesOpen, setNotesOpen] = useState(false);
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

  const runDay = isRunDay(data, date);
  const runs = runsThisWeek(data, date);
  const rs = resetStatus(data, date);
  const note = day?.workoutNote;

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
        {activeLifeItems(data, date)
          .filter(
            (item) =>
              item.id !== "l-book" &&
              item.id !== "l-neck" &&
              item.id !== "l-foot" &&
              item.id !== "l-winning",
          )
          .map((item) =>
            item.id === PEPTIDE_SUPPS_ID ? (
              <PeptideCheckin key={item.id} date={date} day={day} />
            ) : (
            <div key={item.id} className="space-y-2">
              <Row
                testId={`life-${item.id}`}
                label={
                  item.checkin
                    ? `Day ${resetMilestone(data, date) ?? 1} check-in`
                    : item.label
                }
                sub={item.note}
                checked={!!day?.life?.[item.id]}
                onChange={(v) => setLife(item.id, v)}
                privateItem={item.private}
              />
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
                  <button
                    onClick={openWorkout}
                    data-testid="start-today-workout"
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-gradient-to-r from-hot to-hot-deep px-4 py-2.5 text-left font-semibold text-white shadow-lg shadow-hot/20 active:scale-[0.99]"
                  >
                    <DumbbellIcon size={20} />
                    <span className="min-w-0 flex-1">
                      <span className="block leading-tight">
                        {workoutTitle}
                      </span>
                      {workoutSub && (
                        <span className="block truncate text-sm font-medium text-white/85">
                          {workoutSub}
                        </span>
                      )}
                    </span>
                    <ChevronRight size={18} />
                  </button>
                  <Row
                    testId="life-run"
                    label="Running"
                    sub={`${runs} of ${data.settings.runWeeklyMin} runs this week${runDay ? " · run day" : ""}`}
                    checked={!!day?.run}
                    onChange={(v) =>
                      updateDay(
                        date,
                        (d) => void (v ? (d.run = true) : delete d.run),
                      )
                    }
                  />
                  <div className="">
                    {notesOpen ? (
                      <WorkoutNotes
                        date={date}
                        autoFocus
                        id="home-workout-notes"
                      />
                    ) : (
                      <button
                        onClick={() => setNotesOpen(true)}
                        data-testid="open-notes"
                        className="flex min-h-12 w-full items-center gap-2 rounded-2xl border border-line px-4 py-2.5 text-left text-sm"
                      >
                        <span className="font-semibold text-accent-ink">
                          Notes
                        </span>
                        <span
                          className="min-w-0 flex-1 truncate text-muted"
                          data-testid="home-workout-note"
                        >
                          {note
                            ? `Workout note: ${note}`
                            : "Add a workout note"}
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
            ),
          )}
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

      {(() => {
        const item = activeLifeItems(data, date).find(
          (i) => i.id === "l-winning",
        );
        if (!item) return null;
        return (
          <div className="mt-3">
            <div
              data-testid={`life-${item.id}`}
              data-checked={winDone}
              className={`rounded-2xl border px-3 py-2.5 transition-colors ${
                winDone
                  ? "border-accent/60 bg-accent/10"
                  : "border-line bg-card-2"
              }`}
            >
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <span
                  className={`text-[17px] font-semibold leading-tight ${winDone ? "text-fg/80" : ""}`}
                >
                  {item.label}
                </span>
                {winStreak > 0 && (
                  <span
                    className="shrink-0 text-xs text-muted"
                    data-testid="winning-streak-count"
                  >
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
          </div>
        );
      })()}
    </section>
  );
}
