"use client";
import DateScoped from "@/components/DateScoped";
import WaterSection from "@/components/WaterSection";
import { PageHeader } from "@/components/ui";
import { prettyDate } from "@/lib/dates";

export default function WaterPage() {
  return (
    <DateScoped>
      {(date) => (
        <div>
          <PageHeader title="Water" sub={prettyDate(date)} />
          <WaterSection date={date} defaultOpen />
        </div>
      )}
    </DateScoped>
  );
}
