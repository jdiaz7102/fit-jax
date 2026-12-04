"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAppData } from "@/lib/store";
import { addDays, isDateKey, prettyDate, todayKey } from "@/lib/dates";
import { summarizeDay } from "@/lib/completion";
import { lifeSummary } from "@/lib/life";
import { ChevronLeft, ChevronRight } from "./Icons";
import { Ring } from "./ui";
import MorningTab from "./tabs/MorningTab";
import HydrationTab from "./tabs/HydrationTab";
import NutritionTab from "./tabs/NutritionTab";
import WorkoutTab from "./tabs/WorkoutTab";
import SupplementsTab from "./tabs/SupplementsTab";
import PeptideTab from "./tabs/PeptideTab";
import GoalsTab from "./tabs/GoalsTab";
import BodyTab from "./tabs/BodyTab";
import NotesTab from "./tabs/NotesTab";

export const TABS = [
  { id: "morning", label: "Morning", section: "morning", C: MorningTab },
  { id: "hydration", label: "Hydration", section: "hydration", C: HydrationTab },
  { id: "nutrition", label: "Nutrition", section: "nutrition", C: NutritionTab },
  { id: "workouts", label: "Workouts", section: "workout", C: WorkoutTab },
  { id: "supplements", label: "Supplements", section: "supplements", C: SupplementsTab },
  { id: "peptides", label: "Peptide Log", section: null, C: PeptideTab },
  { id: "goals", label: "Daily Goals", section: "goals", C: GoalsTab },
  { id: "body", label: "Body Progress", section: "weighin", C: BodyTab },
  { id: "notes", label: "Notes", section: null, C: NotesTab },
] as const;

export default function DayView() {
  const data = useAppData()!;
  const params = useSearchParams();
  const router = useRouter();
  const raw = params.get("d") ?? "";
  const date = isDateKey(raw) ? raw : todayKey();
  const tabId = params.get("tab") ?? "morning";
  const tab = TABS.find((t) => t.id === tabId) ?? TABS[0];
  const summary = summarizeDay(data, data.days[date], date);
  const life = lifeSummary(data, data.days[date], date);
  const stripRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    stripRef.current?.querySelector<HTMLElement>(`[data-tab="${tab.id}"]`)?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab.id]);

  const go = (d: string, t: string = tab.id) => router.replace(`/day/?d=${d}&tab=${t}`, { scroll: false });
  const isToday = date === todayKey();
  const Comp = tab.C;

  return (
    <div>
      <header className="safe-top sticky top-0 z-30 -mx-4 mb-3 border-b border-line bg-bg/90 px-4 pb-2 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost h-9 w-9 !p-0" onClick={() => go(addDays(date, -1))} aria-label="Previous day">
            <ChevronLeft size={18} />
          </button>
          <div className="min-w-0 flex-1 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent-ink">{isToday ? "Today" : "Daily dashboard"}</p>
            <h1 className="truncate font-display text-xl font-bold" data-testid="day-title">
              {prettyDate(date)}
            </h1>
          </div>
          <button className="btn btn-ghost h-9 w-9 !p-0" onClick={() => go(addDays(date, 1))} aria-label="Next day">
            <ChevronRight size={18} />
          </button>
          <Ring pct={life.pct} size={44} stroke={5}>
            <span className="text-[10px]" data-testid="day-pct" title="Daily Life checklist">
              {life.pct}%
            </span>
          </Ring>
        </div>
        <div ref={stripRef} className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4" role="tablist">
          {TABS.map((t) => {
            const v = t.section ? summary.sections[t.section] : undefined;
            const active = t.id === tab.id;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                data-tab={t.id}
                onClick={() => go(date, t.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active ? "border-accent bg-accent text-on-accent" : "border-line bg-card text-muted"
                }`}
              >
                {t.label}
                {v !== undefined && (
                  <span className={`h-1.5 w-1.5 rounded-full ${v >= 1 ? (active ? "bg-on-accent" : "bg-accent") : v > 0 ? "bg-hot" : "bg-line"}`} />
                )}
              </button>
            );
          })}
        </div>
      </header>
      {data.days[date]?.workoutNote && tab.id !== "workouts" && (
        <button onClick={() => go(date, "workouts")} className="mb-3 block w-full truncate rounded-2xl border border-line bg-card px-3 py-2 text-left text-sm" data-testid="day-workout-note">
          <span className="font-semibold text-accent-ink">Workout note: </span>
          <span className="text-muted">{data.days[date]!.workoutNote}</span>
        </button>
      )}
      <div role="tabpanel" data-testid={`panel-${tab.id}`}>
        <Comp date={date} />
      </div>
      <p className="mt-6 text-center text-xs text-muted">
        <Link href="/" className="text-accent-ink">
          ← Back to home
        </Link>
      </p>
    </div>
  );
}
