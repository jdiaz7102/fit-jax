"use client";
import Link from "next/link";
import { update, useAppData } from "@/lib/store";
import { prettyDate, shortDate, todayKey } from "@/lib/dates";
import { RESET_MILESTONES, resetDate, resetMilestone, resetStatus } from "@/lib/reset";
import { ChevronRight } from "./Icons";
import { lifeItemApplies } from "@/lib/life";
import { checkinMissing } from "@/lib/checkin";

/** 90 Day Reset: Day X of 90, check-in days (Day 1/30/60/90), link to the weekly schedule. */
export default function ResetCard({ date }: { date: string }) {
  const data = useAppData()!;
  const today = todayKey();
  const rs = resetStatus(data, date);
  const milestone = resetMilestone(data, date);
  const checkinItem = data.lifeItems.find((i) => i.id === "l-checkin");
  const isCheckinDay = !!checkinItem && checkinItem.active && lifeItemApplies(data, checkinItem, date);
  const missing = checkinMissing(data, date);
  const nextMilestone = RESET_MILESTONES.map((n) => ({ n, d: resetDate(data, n) })).find((m) => m.d > date);
  const pct = rs.state === "active" ? Math.round((rs.day / rs.total) * 100) : rs.state === "done" ? 100 : 0;
  return (
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="reset-card" aria-labelledby="reset-title">
      <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">90 Day Reset</p>
      <h2 id="reset-title" className="font-display text-xl font-extrabold" data-testid="reset-title">
        {rs.state === "active" ? `Day ${rs.day} of ${rs.total}` : rs.state === "before" ? `Starts ${prettyDate(data.settings.resetStart)}` : "Reset complete"}
      </h2>
      <div className="my-2 h-2 overflow-hidden rounded-full bg-card-2" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="90 Day Reset progress">
        <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </div>
      {rs.state === "before" && (
        <div className="mb-2 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">Day 1 is in {rs.daysUntil} {rs.daysUntil === 1 ? "day" : "days"}. The reset items appear on that day.</span>
          <button className="btn btn-ghost min-h-12 shrink-0 border border-accent/50 px-3 text-sm font-semibold" data-testid="reset-start-today" onClick={() => update((d) => void (d.settings.resetStart = today))}>
            Start today
          </button>
        </div>
      )}
      {isCheckinDay && (
        <div className="mb-2 rounded-2xl border border-accent/50 bg-accent/10 p-3" data-testid="reset-checkin">
          <p className="font-semibold">Monday check-in{milestone ? ` · Day ${milestone}` : ""}</p>
          <p className="text-sm text-muted" data-testid="checkin-summary">
            {missing.length === 0 ? "Complete: body photos and scale photo are in." : `Still missing: ${missing.join(", ")}`}
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-sm font-semibold">
            <Link className="min-h-12 flex-1 rounded-xl border border-line px-3 py-3 text-center" href={`/checkin/?d=${date}&s=photos`} data-testid="checkin-photos-link">
              Progress photos
            </Link>
            <Link className="min-h-12 flex-1 rounded-xl border border-line px-3 py-3 text-center" href={`/checkin/?d=${date}&s=scale`} data-testid="checkin-scale-link">
              Scale
            </Link>
          </div>
        </div>
      )}
      {rs.state !== "done" && nextMilestone && (
        <p className="mb-1 text-sm text-muted" data-testid="reset-next">
          Next check-in: Day {nextMilestone.n}, {shortDate(nextMilestone.d)}
        </p>
      )}
      <Link href="/schedule/" data-testid="open-schedule" className="flex min-h-12 items-center justify-between rounded-2xl border border-line px-4 py-2.5 text-[15px] font-semibold">
        Weekly schedule
        <ChevronRight size={18} className="text-muted" />
      </Link>
    </section>
  );
}
