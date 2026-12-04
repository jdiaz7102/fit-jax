"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useAppData, getState, update } from "@/lib/store";
import { todayKey } from "@/lib/dates";
import { dueReminders, PEPTIDE_REMINDER_TEXT, peptideReminderDue, peptideReminderOn } from "@/lib/reminders";
import { CalendarIcon, ChartIcon, DumbbellIcon, GearIcon, TodayIcon } from "./Icons";
import { LogoMark } from "./Logo";
import { asset } from "@/lib/paths";

const NAV = [
  { href: "/", label: "Calendar", Icon: CalendarIcon },
  { href: "/day/", label: "Today", Icon: TodayIcon },
  { href: "/workouts/", label: "Workouts", Icon: DumbbellIcon },
  { href: "/progress/", label: "Progress", Icon: ChartIcon },
  { href: "/settings/", label: "Settings", Icon: GearIcon },
];

async function notify(title: string, body: string, tag: string, url = asset("/day/")): Promise<boolean> {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return false;
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) await reg.showNotification(title, { body, tag, icon: asset("/icons/icon-192.png"), badge: asset("/icons/icon-192.png"), data: { url } });
    else new Notification(title, { body, tag, icon: asset("/icons/icon-192.png") });
    return true;
  } catch {
    /* notifications are best-effort */
    return false;
  }
}

/** In-app reminder scheduler: runs while FIT JAX is open (see README for iOS limits). */
function useReminderLoop(enabled: boolean) {
  const last = useRef<{ date: string; min: number } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const tick = () => {
      const data = getState();
      if (!data) return;
      const now = new Date();
      const date = todayKey(now);
      const min = now.getHours() * 60 + now.getMinutes();
      const prev = last.current && last.current.date === date ? last.current.min : min; // no backlog storm on open
      for (const r of dueReminders(data, date, prev, min)) void notify("FIT JAX", r.label, r.id + date);
      for (const group of ["morning", "night"] as const) {
        if (!peptideReminderDue(data, date, min, group)) continue;
        const key = group === "night" ? "peptideReminderLastFiredNight" : "peptideReminderLastFired";
        // Mark first so a slow notification can't double-fire; once per day per group.
        update((d) => void (d[key] = date));
        void notify("FIT JAX", PEPTIDE_REMINDER_TEXT, `peptide-log-${group}-${date}`, asset(`/day/?d=${date}&tab=peptides`)).then((shown) => {
          if (!shown) update((d) => void (d[key] === date && delete d[key]));
        });
      }
      last.current = { date, min };
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [enabled]);
}

export default function AppShell({ children }: { children: ReactNode }) {
  const data = useAppData();
  const path = usePathname() || "/";

  useEffect(() => {
    if (data) document.documentElement.dataset.theme = data.settings.theme;
  }, [data]);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register(asset("/sw.js"), { scope: asset("/") }).catch(() => {});
    }
  }, []);

  useReminderLoop(!!data && (data.settings.notificationsEnabled || peptideReminderOn(data)));

  return (
    <div className="mx-auto min-h-dvh w-full max-w-xl">
      <main className="pb-nav px-4">
        {data ? (
          children
        ) : (
          <div className="grid min-h-[80dvh] place-items-center" aria-busy="true">
            <div className="flex flex-col items-center gap-3 opacity-80">
              <LogoMark size={64} />
              <p className="text-sm text-muted">Loading your data…</p>
            </div>
          </div>
        )}
      </main>
      <nav
        aria-label="Main"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl"
      >
        <ul className="mx-auto grid max-w-xl grid-cols-5 px-2 pt-1.5">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            const to = href === "/day/" ? `/day/?d=${todayKey()}` : href;
            return (
              <li key={href}>
                <Link
                  href={to}
                  className={`flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-semibold ${active ? "text-accent-ink" : "text-muted"}`}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={22} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
