"use client";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { updateDay, useAppData } from "@/lib/store";
import { prettyDate, todayKey } from "@/lib/dates";
import { activeLifeItems } from "@/lib/life";
import { suggestWorkout } from "@/lib/rotation";
import { CheckBox, Ring } from "./ui";
import { ChevronRight, DumbbellIcon, LockIcon, MoonIcon, SparkleIcon, SunIcon, SunriseIcon } from "./Icons";
import WorkoutNotes from "./WorkoutNotes";
import PeptideCheckin from "./PeptideCheckin";
import { PEPTIDE_SUPPS_ID } from "@/lib/peptideSchedule";
import type { LifeItem } from "@/lib/types";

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
      className={`flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-2xl border px-3.5 py-3 transition-colors active:scale-[0.99] ${
        checked ? "border-accent/70 bg-accent/15 shadow-[inset_0_0_0_1px_color-mix(in_srgb,var(--accent)_25%,transparent)]" : "border-line/80 bg-card-2/80"
      }`}
    >
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <CheckBox checked={checked} soft />
      <span className="min-w-0 flex-1">
        <span
          className={`flex items-center gap-1.5 text-[17px] font-semibold leading-tight ${checked ? "text-fg/70" : ""}`}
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

  const note = day?.workoutNote;

  const homeGroups = LIFE_GROUPS.filter((g) => g.home !== false);
  const groupIds = new Set(homeGroups.map((g) => g.id));
  const visibleItems = activeLifeItems(data, date).filter(
    (item) => !!(item.group && groupIds.has(item.group)),
  );
  const itemDone = (i: LifeItem) =>
    i.id === "l-gym" ? !!(day?.gymDone || day?.runDone || day?.life?.["l-gym"]) : !!day?.life?.[i.id];
  let overallDone = 0;
  let overallTotal = 0;
  for (const g of homeGroups) {
    const members = visibleItems.filter((i) => i.group === g.id);
    overallTotal += members.length;
    overallDone += members.filter(itemDone).length;
  }
  const overallPct = overallTotal ? Math.round((overallDone / overallTotal) * 100) : 0;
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
            label={item.label}
            sub={item.id === "l-selfimage" ? undefined : item.note}
            checked={!!day?.life?.[item.id]}
            onChange={(v) => setLife(item.id, v)}
            privateItem={item.private}
          />
        )}
        {item.id === "l-selfimage" && (
          <div className="space-y-1.5">
            <label htmlFor="selfimage-text" className="block text-sm font-semibold" data-testid="selfimage-prompt">
              How do you see yourself today?
            </label>
            <textarea
              id="selfimage-text"
              data-testid="selfimage-text"
              aria-label="How do you see yourself today?"
              className="field min-h-24 w-full leading-relaxed"
              value={day?.selfImageText ?? ""}
              onChange={(e) =>
                updateDay(date, (d) => void (d.selfImageText = e.target.value))
              }
            />
          </div>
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
                  <CheckBox checked={c.on} soft />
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
      className="space-y-3.5"
      data-testid="daily-life"
      aria-label="Daily Life"
    >
      <div className="flex items-center justify-between gap-3 px-0.5" data-testid="home-day-summary">
        <p className="font-display text-[15px] font-semibold leading-tight" data-testid="home-day-date">
          {prettyDate(date)}
        </p>
        <Ring pct={overallPct} size={48} stroke={5}>
          <span className="text-[10px] font-bold tabular-nums" data-testid="home-day-ring">
            {overallDone}/{overallTotal}
          </span>
        </Ring>
      </div>
      <div className="space-y-3.5">
        {(() => {
          const seen = new Set<string>();
          const nodes: ReactNode[] = [];
          const GROUP_ICON: Record<string, (p: { size?: number }) => ReactNode> = {
            morning: SunriseIcon,
            afternoon: SunIcon,
            night: MoonIcon,
            reminders: SparkleIcon,
          };
          for (const item of visibleItems) {
            if (item.group && groupIds.has(item.group)) {
              if (seen.has(item.group)) continue;
              seen.add(item.group);
              const meta = LIFE_GROUPS.find((g) => g.id === item.group)!;
              const members = visibleItems.filter((i) => i.group === item.group);
              const done = members.filter(itemDone).length;
              const nextItem = members.find((i) => !itemDone(i));
              const open = !!groupOpen[item.group];
              const Icon = GROUP_ICON[item.group] ?? SunIcon;
              const pct = members.length ? Math.round((done / members.length) * 100) : 0;
              nodes.push(
                <div key={item.group} className={`life-group life-group-${item.group}`} data-testid={`life-group-${item.group}`}>
                  <button
                    type="button"
                    onClick={() => setGroupOpen((s) => ({ ...s, [item.group!]: !s[item.group!] }))}
                    aria-expanded={open}
                    aria-controls={`life-group-panel-${item.group}`}
                    data-testid={`life-group-toggle-${item.group}`}
                    className="flex min-h-[4.25rem] w-full items-center gap-3 px-3.5 py-3.5 text-left"
                  >
                    <span className="life-group-icon" aria-hidden>
                      <Icon size={22} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-semibold leading-tight">{meta.label}</span>
                      <span className="mt-0.5 block text-xs text-muted" data-testid={`life-group-count-${item.group}`}>
                        {done} of {members.length} done
                      </span>
                      <span className="life-group-track mt-1.5 block h-1.5 overflow-hidden rounded-full" aria-hidden="true">
                        <span className="life-group-bar block h-full rounded-full transition-[width] duration-300" style={{ width: `${pct}%` }} />
                      </span>
                      {!open && nextItem && (
                        <span className="mt-1 block truncate text-xs text-muted">{nextItem.label}</span>
                      )}
                    </span>
                    <ChevronRight size={20} className={`shrink-0 text-muted transition-transform ${open ? "rotate-90" : ""}`} />
                  </button>
                  {open && (
                    <div id={`life-group-panel-${item.group}`} className="space-y-2 px-3 pb-3" data-testid={`life-group-panel-${item.group}`}>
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

    </section>
  );
}
