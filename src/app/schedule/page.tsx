"use client";
import Link from "next/link";
import { PageHeader, Card } from "@/components/ui";
import { fromKey, shortDate, todayKey } from "@/lib/dates";
import { useAppData } from "@/lib/store";
import { morningPhase, resetStatus, weekPlan, weekdayName } from "@/lib/reset";

/** Weekly Schedule: Sun to Sat from the 90 Day Reset. Workouts rotate by completion, so the gym slot is the next one in rotation. */
export default function SchedulePage() {
  const data = useAppData()!;
  const today = todayKey();
  const rs = resetStatus(data, today);
  const todayWd = fromKey(today).getDay();
  const plan = weekPlan(data, today);
  const phase = morningPhase(data, today);
  const sub =
    rs.state === "active"
      ? `Day ${rs.day} of ${rs.total}`
      : rs.state === "before"
        ? `Starts ${shortDate(data.settings.resetStart)}`
        : "90 Day Reset complete";
  return (
    <div className="space-y-4">
      <PageHeader title="Weekly schedule" sub={sub} />
      <p className="text-sm text-muted" data-testid="schedule-phase">
        <span className="font-semibold">{phase.name}.</span> {phase.note}
      </p>
      <div className="space-y-3" data-testid="week-schedule">
        {plan.map((p) => (
          <Card key={p.weekday} className={p.weekday === todayWd ? "ring-2 ring-accent" : ""}>
            <section data-testid={`sched-${p.weekday}`} aria-label={weekdayName(p.weekday)}>
              <h3 className="mb-2 font-display text-lg font-bold uppercase tracking-wider">
                {weekdayName(p.weekday)}
                {p.weekday === todayWd && <span className="ml-2 text-xs text-accent-ink">Today</span>}
              </h3>
              {([["Morning", p.morning], ["Afternoon", p.afternoon], ["Evening", p.evening]] as const).map(([slot, items]) => {
                const timed = slot === "Morning" && p.weekday >= 1 && p.weekday <= 5;
                return (
                <div key={slot} className="flex gap-3 py-1 text-[15px]">
                  <span className="w-20 shrink-0 text-xs font-bold uppercase tracking-widest text-muted">{slot}</span>
                  <span className="min-w-0 flex-1" data-testid={`sched-${p.weekday}-${slot.toLowerCase()}`}>
                    {!items.length ? "—" : timed ? (
                      <ul className="space-y-1">
                        {items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    ) : (
                      items.join(" · ")
                    )}
                  </span>
                </div>
                );
              })}
            </section>
          </Card>
        ))}
      </div>
      <Card title="Every day">
        <p className="text-[15px]">
          Pray, pray for others, 1 page of the Bible, 20 minutes of quiet time, stretching, peptides and supplements, water ({data.settings.waterGoalOz} oz),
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
