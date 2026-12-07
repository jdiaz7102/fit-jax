"use client";
import { todayKey } from "@/lib/dates";
import { LogoMark, Wordmark } from "@/components/Logo";
import DailyLife from "@/components/DailyLife";

/** Home: only the Morning, Afternoon and Night checklists, plus app chrome. */
export default function HomePage() {
  return (
    <div className="space-y-4">
      <header className="safe-top flex items-center gap-2.5 pt-1">
        <LogoMark size={32} />
        <Wordmark className="!text-xl" />
      </header>
      <DailyLife date={todayKey()} />
    </div>
  );
}
