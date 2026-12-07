"use client";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import DateScoped from "@/components/DateScoped";
import CheckinFlow from "@/components/CheckinFlow";
import { PageHeader } from "@/components/ui";
import { prettyDate } from "@/lib/dates";

function Body({ date }: { date: string }) {
  const s = useSearchParams().get("s");
  return (
    <div>
      <PageHeader title="Monday check-in" sub={prettyDate(date)} />
      <CheckinFlow date={date} initial={s === "scale" ? "scale" : "photos"} />
    </div>
  );
}

export default function CheckinPage() {
  return (
    <DateScoped>
      {(date) => (
        <Suspense fallback={null}>
          <Body date={date} />
        </Suspense>
      )}
    </DateScoped>
  );
}
