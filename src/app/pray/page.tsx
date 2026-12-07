"use client";
import DateScoped from "@/components/DateScoped";
import NightList from "@/components/NightList";
import { PageHeader } from "@/components/ui";
import { prettyDate } from "@/lib/dates";

/** Plain Daily Life checklist for Pray before I eat. No alarms or notifications. */
export default function PrayPage() {
  return (
    <DateScoped>
      {(date) => (
        <div>
          <PageHeader title="Pray before I eat" sub={prettyDate(date)} />
          <section className="rounded-3xl border border-line bg-card p-4" data-testid="pray-page">
            <NightList date={date} group="pray" />
          </section>
        </div>
      )}
    </DateScoped>
  );
}
