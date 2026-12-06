"use client";
import PlanNotes from "@/components/PlanNotes";
import Link from "next/link";
import { useState } from "react";
import { update, useAppData } from "@/lib/store";
import { lastCompletedWorkout, rotationOrder, suggestWorkout } from "@/lib/rotation";
import { addDays, shortDate, todayKey, uid } from "@/lib/dates";
import type { Exercise, ExerciseSection, Workout } from "@/lib/types";
import { Card, PageHeader, Pill, Toggle } from "@/components/ui";
import { StarIcon, TrashIcon, ChevronRight } from "@/components/Icons";
import VideoDemo from "@/components/VideoDemo";

const SECTIONS: ExerciseSection[] = ["warmup", "main", "cardio", "core", "finish"];

export default function WorkoutsPage() {
  const data = useAppData()!;
  const today = todayKey();
  const next = suggestWorkout(data.workouts, data.days, addDays(today, 1));
  const todays = data.days[today]?.workout;
  const last = lastCompletedWorkout(data.days, addDays(today, 1));
  const lastW = data.workouts.find((w) => w.id === last?.workoutId);
  const order = [...data.workouts].sort((a, b) => a.position - b.position);
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const recent = Object.entries(data.days)
    .filter(([, d]) => d.workout)
    .sort(([a], [b]) => b.localeCompare(a))
    .slice(0, 10);

  return (
    <div>
      <PageHeader
        title="Workouts"
        sub={`${rotationOrder(data.workouts).length}-day rotation · not tied to weekdays`}
        right={
          <button className={`btn !py-1.5 text-sm ${editing ? "btn-primary" : "btn-ghost"}`} onClick={() => setEditing((e) => !e)} data-testid="edit-program">
            {editing ? "Done" : "Edit"}
          </button>
        }
      />
      <Card className="mb-4 bg-gradient-to-br from-card to-card-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-ink">{todays ? "Up next after today" : "Up next"}</p>
        <p className="font-display text-2xl font-extrabold" data-testid="next-workout">
          {(todays ? next : suggestWorkout(data.workouts, data.days, today))?.name ?? "—"}:{" "}
          {(todays ? next : suggestWorkout(data.workouts, data.days, today))?.focus ?? ""}
        </p>
        <p className="text-sm text-muted">{lastW ? `Last completed: ${lastW.name} on ${shortDate(last!.date)}` : "No workouts completed yet."}</p>
        <Link href={`/day/?d=${today}&tab=workouts`} className="btn btn-primary mt-3 w-full">
          Go to today&apos;s workout
        </Link>
      </Card>

      <PlanNotes className="mb-4 px-1" />

      <div className="space-y-3">
        {order.map((w) => (
          <Card key={w.id} className={w.active ? "" : "opacity-60"}>
            <button className="flex w-full items-center justify-between text-left" onClick={() => setOpen(open === w.id ? null : w.id)}>
              <span>
                <span className="font-display text-xl font-bold">{w.name}</span>
                <span className="block text-sm text-muted">{w.focus}</span>
              </span>
              <span className="flex items-center gap-2">
                {!w.active && <Pill>Off</Pill>}
                <span className="text-xs text-muted">
                  {w.exercises.filter((e) => e.videoUrl).length}/{w.exercises.length} videos
                </span>
                <ChevronRight className={`text-muted transition-transform ${open === w.id ? "rotate-90" : ""}`} />
              </span>
            </button>
            {open === w.id && (editing ? <WorkoutEditor w={w} count={order.length} /> : <WorkoutDetail w={w} />)}
          </Card>
        ))}
      </div>
      {editing && (
        <button
          className="btn btn-ghost mt-3 w-full"
          onClick={() =>
            update((d) => {
              const pos = Math.max(0, ...d.workouts.map((w) => w.position)) + 1;
              d.workouts.push({ id: uid(), position: pos, name: `Day ${pos}`, focus: "New workout", active: true, exercises: [] });
            })
          }
        >
          + Add workout day
        </button>
      )}

      <Card className="mt-4" title="Recent sessions">
        {recent.length ? (
          <ul className="divide-y divide-line text-sm">
            {recent.map(([date, d]) => {
              const w = data.workouts.find((x) => x.id === d.workout!.workoutId);
              return (
                <li key={date}>
                  <Link href={`/day/?d=${date}&tab=workouts`} className="flex justify-between py-2">
                    <span>{shortDate(date)}</span>
                    <span className="text-muted">
                      {d.workout!.kind === "rest" ? "Rest day" : `${w?.name ?? "Workout"} · ${d.workout!.status === "completed" ? "done" : "in progress"}`}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Your sessions will show here.</p>
        )}
      </Card>
      <p className="mt-3 text-center text-xs text-muted">Rotation order: {rotationOrder(data.workouts).map((w) => w.name).join(" → ")}</p>
    </div>
  );
}

function WorkoutDetail({ w }: { w: Workout }) {
  return (
    <ul className="mt-3 space-y-2">
      {w.exercises.map((e) => (
        <li key={e.id} className="rounded-2xl border border-line bg-card-2 p-3">
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-1.5 font-medium">
              {e.priority && <StarIcon size={13} className="text-accent-ink" />}
              {e.name}
            </span>
            <span className="text-muted">{e.sets > 1 ? `${e.sets}×${e.reps}` : e.reps}</span>
          </div>
          <VideoDemo workoutId={w.id} ex={e} />
        </li>
      ))}
    </ul>
  );
}

function WorkoutEditor({ w, count }: { w: Workout; count: number }) {
  const edit = (fn: (x: Workout) => void) =>
    update((d) => {
      const x = d.workouts.find((y) => y.id === w.id);
      if (x) fn(x);
    });
  const editEx = (id: string, fn: (e: Exercise) => void) =>
    edit((x) => {
      const e = x.exercises.find((y) => y.id === id);
      if (e) fn(e);
    });
  const move = (i: number, dir: -1 | 1) =>
    edit((x) => {
      const j = i + dir;
      if (j < 0 || j >= x.exercises.length) return;
      [x.exercises[i], x.exercises[j]] = [x.exercises[j], x.exercises[i]];
    });

  return (
    <div className="mt-3 space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <input className="field" aria-label="Workout name" value={w.name} onChange={(e) => edit((x) => void (x.name = e.target.value))} />
        <select className="field" aria-label="Position in rotation" value={w.position} onChange={(e) => edit((x) => void (x.position = Number(e.target.value)))}>
          {Array.from({ length: Math.max(count, w.position) }, (_, i) => (
            <option key={i} value={i + 1}>
              Position {i + 1}
            </option>
          ))}
        </select>
        <input className="field col-span-2" aria-label="Focus" value={w.focus} onChange={(e) => edit((x) => void (x.focus = e.target.value))} />
      </div>
      <Toggle label="In rotation" checked={w.active} onChange={(v) => edit((x) => void (x.active = v))} />
      {w.exercises.map((e, i) => (
        <div key={e.id} className="space-y-2 rounded-2xl border border-line bg-card-2 p-3">
          <input className="field" aria-label="Exercise name" value={e.name} onChange={(ev) => editEx(e.id, (x) => void (x.name = ev.target.value))} />
          <div className="grid grid-cols-[1fr_4rem_1fr] gap-2">
            <select className="field !px-2" aria-label="Section" value={e.section} onChange={(ev) => editEx(e.id, (x) => void (x.section = ev.target.value as ExerciseSection))}>
              {SECTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <input className="field !px-2" type="number" min={1} max={12} aria-label="Sets" value={e.sets} onChange={(ev) => editEx(e.id, (x) => void (x.sets = Math.max(1, Math.min(12, Number(ev.target.value) || 1))))} />
            <input className="field !px-2" aria-label="Reps / target" value={e.reps} onChange={(ev) => editEx(e.id, (x) => void (x.reps = ev.target.value))} />
          </div>
          <div className="flex items-center justify-between text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={e.priority} onChange={(ev) => editEx(e.id, (x) => void (x.priority = ev.target.checked))} /> Priority
            </label>
            <span className="flex gap-3 text-muted">
              <button onClick={() => move(i, -1)} aria-label="Move up">↑</button>
              <button onClick={() => move(i, 1)} aria-label="Move down">↓</button>
              <button aria-label="Remove exercise" onClick={() => confirm(`Remove ${e.name}?`) && edit((x) => void (x.exercises = x.exercises.filter((y) => y.id !== e.id)))}>
                <TrashIcon size={16} />
              </button>
            </span>
          </div>
          <VideoDemo workoutId={w.id} ex={e} />
        </div>
      ))}
      <button className="btn btn-ghost w-full" onClick={() => edit((x) => void x.exercises.push({ id: uid(), name: "New exercise", section: "main", sets: 3, reps: "12", priority: false }))}>
        + Add exercise
      </button>
    </div>
  );
}
