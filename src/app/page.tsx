"use client";
import { useState } from "react";
import { todayKey } from "@/lib/dates";
import { LogoMark, Wordmark } from "@/components/Logo";
import DailyLife from "@/components/DailyLife";
import MonthStrip from "@/components/MonthStrip";

/** Home: month strip plus the Morning, Afternoon, Night and Reminders checklists. */
export default function HomePage() {
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  return (
    <div className="space-y-5">
      <header className="safe-top flex items-center gap-3 pt-2">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent/25 to-accent/5 shadow-[0_8px_20px_color-mix(in_srgb,var(--accent)_18%,transparent)] ring-1 ring-accent/25">
          <LogoMark size={36} />
        </span>
        <Wordmark className="!text-[1.7rem] !leading-none tracking-tight" />
      </header>
      <MonthStrip selected={selected} onSelect={setSelected} />
      <DailyLife date={selected} />
    </div>
  );
}
