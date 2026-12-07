"use client";
import DateScoped from "@/components/DateScoped";
import WinningStreak from "@/components/WinningStreak";
import { PageHeader } from "@/components/ui";
import { prettyDate } from "@/lib/dates";

export default function StreakPage() {
  return (
    <DateScoped>
      {(date) => (
        <div>
          <PageHeader title="Winning streak" sub={prettyDate(date)} />
          <section className="rounded-3xl border border-line bg-card p-4" data-testid="winning-streak-page">
            <WinningStreak date={date} />
          </section>
        </div>
      )}
    </DateScoped>
  );
}
