"use client";
import WorkoutNotes from "../WorkoutNotes";
import { useState } from "react";
import { updateDay, useAppData } from "@/lib/store";
import { previousPerformance, rotationOrder, suggestWorkout } from "@/lib/rotation";
import { workoutSetProgress } from "@/lib/completion";
import { shortDate } from "@/lib/dates";
import type { DayLog, Exercise, ExerciseSection, SetLog, Workout } from "@/lib/types";
import { Card, CheckBox, Pill, ProgressBar } from "../ui";
import { StarIcon } from "../Icons";
import VideoDemo from "../VideoDemo";
import PlanNotes from "../PlanNotes";

const SECTION_LABEL: Record<ExerciseSection, string> = {
  warmup: "Warm-up",
  main: "Workout",
  cardio: "Choose one cardio",
  core: "Core",
  finish: "Finish",
};
const ORDER: ExerciseSection[] = ["warmup", "cardio", "main", "core", "finish"];

function blankSets(n: number): SetLog[] {
  return Array.from({ length: n }, () => ({ weight: null, reps: null, done: false }));
}

export default function WorkoutTab({ date }: { date: string }) {
  return (
    <div className="space-y-4">
      <WorkoutSession date={date} />
      <WorkoutNotes date={date} />
    </div>
  );
}

function WorkoutSession({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const session = day?.workout;
  const suggested = suggestWorkout(data.workouts, data.days, date);
  const order = rotationOrder(data.workouts);
  const [pick, setPick] = useState<string>("");
  const chosenId = pick || suggested?.id || "";

  const start = (workoutId: string) =>
    updateDay(date, (d) => {
      const prevSets = d.workout?.sets ?? {};
      d.workout = { kind: "workout", workoutId, status: "in_progress", sets: prevSets };
    });

  if (!session) {
    return (
      <div className="space-y-4">
        <Card className="bg-gradient-to-br from-card to-card-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-ink">Suggested next in rotation</p>
          {suggested ? (
            <>
              <h2 className="font-display text-3xl font-extrabold" data-testid="suggested-workout">
                {suggested.name}
              </h2>
              <p className="text-muted">{suggested.focus}</p>
            </>
          ) : (
            <p className="text-muted">Add or activate a workout in Settings.</p>
          )}
          <p className="mt-2 text-xs text-muted">Based on your last completed workout. Rest days don&apos;t move the rotation.</p>
          <label className="mt-4 block text-xs font-semibold text-muted" htmlFor="pick-workout">
            Or pick a different workout
          </label>
          <select id="pick-workout" className="field mt-1" value={chosenId} onChange={(e) => setPick(e.target.value)} data-testid="pick-workout">
            {order.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}: {w.focus}
                {w.id === suggested?.id ? " (suggested)" : ""}
              </option>
            ))}
          </select>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button className="btn btn-primary" disabled={!chosenId} onClick={() => start(chosenId)} data-testid="start-workout">
              Start workout
            </button>
            <button
              className="btn btn-ghost"
              data-testid="rest-day"
              onClick={() => updateDay(date, (d) => void (d.workout = { kind: "rest", status: "completed", sets: {} }))}
            >
              Take a rest day
            </button>
          </div>
        </Card>
        {suggested && <ProgramPreview workout={data.workouts.find((w) => w.id === chosenId) ?? suggested} />}
      </div>
    );
  }

  if (session.kind === "rest") {
    return (
      <Card className="text-center">
        <p className="text-5xl">🧘‍♀️</p>
        <h2 className="mt-2 font-display text-3xl font-extrabold">Rest day</h2>
        <p className="text-muted">Recovery is part of the program. Your rotation stays on {suggested?.name ?? "Day 1"}.</p>
        <button className="btn btn-ghost mt-4" onClick={() => updateDay(date, (d) => void delete d.workout)} data-testid="undo-rest">
          Undo rest day
        </button>
      </Card>
    );
  }

  const workout = data.workouts.find((w) => w.id === session.workoutId);
  if (!workout) {
    return (
      <Card>
        <p className="text-muted">This workout was removed. </p>
        <button className="btn btn-ghost mt-2" onClick={() => updateDay(date, (d) => void delete d.workout)}>
          Reset this day
        </button>
      </Card>
    );
  }
  return <ActiveWorkout date={date} workout={workout} day={day!} order={order} />;
}

function ProgramPreview({ workout }: { workout: Workout }) {
  return (
    <Card title={`${workout.name} preview`}>
      <ul className="space-y-1.5 text-sm">
        {workout.exercises.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              {e.priority && <StarIcon size={13} className="text-accent-ink" />}
              {e.name}
            </span>
            <span className="text-muted">{e.sets > 1 ? `${e.sets}×${e.reps}` : e.reps}</span>
          </li>
        ))}
      </ul>
      <PlanNotes className="mt-3" />
    </Card>
  );
}

function ActiveWorkout({ date, workout, day, order }: { date: string; workout: Workout; day: DayLog; order: Workout[] }) {
  const data = useAppData()!;
  const session = day.workout!;
  const prog = workoutSetProgress(workout, day);
  const completed = session.status === "completed";

  const setVal = (exId: string, n: number, idx: number, patch: Partial<SetLog>) =>
    updateDay(date, (d) => {
      const w = d.workout!;
      const sets = w.sets[exId] ? [...w.sets[exId]] : blankSets(n);
      while (sets.length < n) sets.push({ weight: null, reps: null, done: false });
      sets[idx] = { ...sets[idx], ...patch };
      w.sets[exId] = sets;
    });

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-card to-card-2">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-accent-ink">{completed ? "Completed" : "In progress"}</p>
            <h2 className="font-display text-3xl font-extrabold" data-testid="active-workout">
              {workout.name}
            </h2>
            <p className="text-muted">{workout.focus}</p>
          </div>
          {completed ? <Pill tone="accent">Done</Pill> : <Pill tone="hot">{prog.done}/{prog.total} sets</Pill>}
        </div>
        <div className="mt-3">
          <ProgressBar value={completed ? 1 : prog.done} max={completed ? 1 : prog.total || 1} label="Workout progress" />
        </div>
        {workout.note && <p className="mt-2 text-sm text-muted">{workout.note}</p>}
        <PlanNotes className="mt-2" />
        <div className="mt-3 flex flex-wrap gap-2">
          <select
            aria-label="Switch workout"
            className="field !w-auto flex-1 !py-1.5 text-sm"
            value={workout.id}
            onChange={(e) => updateDay(date, (d) => void (d.workout!.workoutId = e.target.value))}
          >
            {order.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}: {w.focus}
              </option>
            ))}
          </select>
          <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => updateDay(date, (d) => void delete d.workout)}>
            Cancel
          </button>
        </div>
      </Card>

      {ORDER.map((sec) => {
        const list = workout.exercises.filter((e) => e.section === sec);
        if (!list.length) return null;
        return (
          <div key={sec}>
            <h3 className="mb-2 px-1 font-display text-sm font-bold uppercase tracking-[0.2em] text-muted">
              {SECTION_LABEL[sec]}
              {sec === "core" && workout.id === "w3" ? " · circuit, 3 rounds" : ""}
            </h3>
            <div className="space-y-3">
              {list.map((ex) => (
                <ExerciseCard
                  key={ex.id}
                  ex={ex}
                  workoutId={workout.id}
                  sets={session.sets[ex.id]}
                  prev={previousPerformance(data.days, ex.id, date)}
                  cardioChoice={session.cardioChoice}
                  onChoose={() => updateDay(date, (d) => void (d.workout!.cardioChoice = ex.id))}
                  setVal={(idx, patch) => setVal(ex.id, ex.sets, idx, patch)}
                />
              ))}
            </div>
          </div>
        );
      })}

      {completed ? (
        <button className="btn btn-ghost w-full" onClick={() => updateDay(date, (d) => void ((d.workout!.status = "in_progress"), delete d.workout!.completedAt))}>
          Reopen workout
        </button>
      ) : (
        <button
          className="btn btn-primary w-full py-3 text-lg"
          data-testid="complete-workout"
          onClick={() => updateDay(date, (d) => void ((d.workout!.status = "completed"), (d.workout!.completedAt = new Date().toISOString())))}
        >
          Complete workout
        </button>
      )}
    </div>
  );
}

function ExerciseCard({
  ex,
  workoutId,
  sets,
  prev,
  cardioChoice,
  onChoose,
  setVal,
}: {
  ex: Exercise;
  workoutId: string;
  sets?: SetLog[];
  prev: { date: string; sets: SetLog[] } | null;
  cardioChoice?: string;
  onChoose: () => void;
  setVal: (idx: number, patch: Partial<SetLog>) => void;
}) {
  const rows = Array.from({ length: ex.sets }, (_, i) => sets?.[i] ?? { weight: null, reps: null, done: false });
  const simple = ex.section === "warmup" || ex.section === "finish" || ex.section === "cardio";
  const chosen = ex.section === "cardio" && cardioChoice === ex.id;
  const prevText = prev
    ? prev.sets
        .filter((s) => s.weight != null || s.reps != null)
        .map((s) => `${s.weight ?? "–"}×${s.reps ?? "–"}`)
        .join(", ")
    : "";

  return (
    <Card className={`!p-3.5 ${ex.priority ? "border-accent/50" : ""} ${chosen ? "ring-1 ring-accent" : ""}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            {ex.priority && <StarIcon size={14} className="shrink-0 text-accent-ink" aria-label="Priority exercise" />}
            {ex.name}
          </p>
          <p className="text-sm text-muted">{ex.sets > 1 ? `${ex.sets} × ${ex.reps}` : ex.reps}</p>
        </div>
        {ex.priority && <Pill tone="accent">Priority</Pill>}
        {ex.section === "cardio" && (
          <button className={`btn !px-3 !py-1 text-xs ${chosen ? "btn-primary" : "btn-ghost"}`} onClick={onChoose}>
            {chosen ? "Chosen" : "Choose"}
          </button>
        )}
      </div>

      {simple ? (
        (ex.section !== "cardio" || chosen) && (
          <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" className="peer sr-only" checked={rows[0].done} onChange={(e) => setVal(0, { done: e.target.checked })} />
            <CheckBox checked={rows[0].done} small />
            Done
          </label>
        )
      ) : (
        <div className="mt-3">
          <div className="grid grid-cols-[2.2rem_1fr_1fr_2.2rem] gap-2 px-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted">
            <span>Set</span>
            <span>Weight (lb)</span>
            <span>Reps</span>
            <span className="text-center">✓</span>
          </div>
          {rows.map((s, i) => (
            <div key={i} className="mt-1.5 grid grid-cols-[2.2rem_1fr_1fr_2.2rem] items-center gap-2" data-testid={`set-${ex.id}-${i + 1}`}>
              <span className="text-center text-sm font-bold text-muted">{i + 1}</span>
              <input
                className="field !py-1.5"
                type="number"
                inputMode="decimal"
                aria-label={`${ex.name} set ${i + 1} weight`}
                placeholder={prev?.sets[i]?.weight != null ? String(prev.sets[i].weight) : "lb"}
                value={s.weight ?? ""}
                onChange={(e) => setVal(i, { weight: e.target.value === "" ? null : Number(e.target.value) })}
              />
              <input
                className="field !py-1.5"
                type="number"
                inputMode="numeric"
                aria-label={`${ex.name} set ${i + 1} reps`}
                placeholder={ex.reps.replace(/[^\d–-].*$/, "") || "reps"}
                value={s.reps ?? ""}
                onChange={(e) => setVal(i, { reps: e.target.value === "" ? null : Number(e.target.value) })}
              />
              <label className="flex cursor-pointer justify-center">
                <input type="checkbox" className="peer sr-only" checked={s.done} onChange={(e) => setVal(i, { done: e.target.checked })} aria-label={`${ex.name} set ${i + 1} done`} />
                <CheckBox checked={s.done} small />
              </label>
            </div>
          ))}
          <p className="mt-2 text-xs text-muted" data-testid={`prev-${ex.id}`}>
            {prev && prevText ? `Last time (${shortDate(prev.date)}): ${prevText}` : "No previous log yet."}
          </p>
        </div>
      )}
      <VideoDemo workoutId={workoutId} ex={ex} />
    </Card>
  );
}
