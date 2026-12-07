"use client";
import DateScoped from "@/components/DateScoped";
import NightList from "@/components/NightList";
import { PageHeader } from "@/components/ui";
import { prettyDate } from "@/lib/dates";

export default function NightPage() {
  return (
    <DateScoped>
      {(date) => (
        <div>
          <PageHeader title="Night" sub={prettyDate(date)} />
          <section className="rounded-3xl border border-line bg-card p-4" data-testid="night-page">
            <NightList date={date} />
          </section>
        </div>
      )}
    </DateScoped>
  );
}
