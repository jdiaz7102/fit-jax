"use client";
import DateScoped from "@/components/DateScoped";
import WordOfWeek from "@/components/WordOfWeek";
import { PageHeader } from "@/components/ui";

export default function WordPage() {
  return (
    <DateScoped>
      {(date) => (
        <div>
          <PageHeader title="Word of the week" />
          <WordOfWeek date={date} />
        </div>
      )}
    </DateScoped>
  );
}
