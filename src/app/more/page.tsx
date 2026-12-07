"use client";
import Link from "next/link";
import { todayKey } from "@/lib/dates";
import { ChevronRight } from "@/components/Icons";
import { PageHeader } from "@/components/ui";
import WeeklyWeighIn from "@/components/WeeklyWeighIn";
import MonthlyPictures from "@/components/MonthlyPictures";

/** Everything that isn't on Home, as one simple list. Day tabs open for today. */
export default function MorePage() {
  const d = todayKey();
  const groups: { title: string; items: { label: string; sub?: string; href: string; id: string }[] }[] = [
    {
      title: "Today in detail",
      items: [
        { id: "morning", label: "Morning routine", sub: "Breakfast, self-image, peptides", href: `/day/?d=${d}&tab=morning` },
        { id: "hydration", label: "Hydration", href: `/day/?d=${d}&tab=hydration` },
        { id: "nutrition", label: "Nutrition", href: `/day/?d=${d}&tab=nutrition` },
        { id: "supplements", label: "Supplements", href: `/day/?d=${d}&tab=supplements` },
        { id: "peptides", label: "Peptide log", sub: "Morning and night", href: `/day/?d=${d}&tab=peptides` },
        { id: "body", label: "Body progress", sub: "Weigh-in, measurements, weight history", href: `/day/?d=${d}&tab=body` },
        { id: "notes", label: "Personal notes", href: `/day/?d=${d}&tab=notes` },
        { id: "workout-today", label: "Today's workout and notes", href: `/day/?d=${d}&tab=workouts` },
      ],
    },
    {
      title: "Progress & setup",
      items: [
        { id: "other-measures", label: "Other measurements", sub: "Neck, waist, and other body measurements", href: "/measures/" },
        { id: "progress", label: "Progress photos and charts", href: "/progress/" },
        { id: "workouts", label: "Workout program", sub: "Days, exercises, videos", href: "/workouts/" },
        { id: "settings", label: "Settings", sub: "Daily Life items, reminders", href: "/settings/" },
        { id: "backup", label: "Backup and export", href: "/settings/#backup" },
      ],
    },
  ];
  return (
    <div className="space-y-4">
      <PageHeader title="More" />
      <section>
        <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-widest text-muted">{groups[0].title}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card" data-testid="more-today">
          {groups[0].items.map((it) => (
            <li key={it.id}>
              <Link href={it.href} data-testid={`more-${it.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-card-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold">{it.label}</span>
                  {it.sub && <span className="block text-xs text-muted">{it.sub}</span>}
                </span>
                <ChevronRight size={18} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <WeeklyWeighIn />
      <MonthlyPictures />
      <section>
        <h2 className="mb-1.5 px-1 text-xs font-bold uppercase tracking-widest text-muted">{groups[1].title}</h2>
        <ul className="divide-y divide-line overflow-hidden rounded-3xl border border-line bg-card" data-testid="more-setup">
          {groups[1].items.map((it) => (
            <li key={it.id}>
              <Link href={it.href} data-testid={`more-${it.id}`} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-card-2">
                <span className="min-w-0 flex-1">
                  <span className="block text-[17px] font-semibold">{it.label}</span>
                  {it.sub && <span className="block text-xs text-muted">{it.sub}</span>}
                </span>
                <ChevronRight size={18} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
