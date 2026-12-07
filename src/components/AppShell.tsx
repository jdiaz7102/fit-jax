"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { useAppData, getState, update } from "@/lib/store";
import { todayKey } from "@/lib/dates";
import { dueReminders, PEPTIDE_REMINDER_TEXT, peptideReminderDue, peptideReminderOn, reminderNotifyText } from "@/lib/reminders";
import { ToastHost } from "./Toast";
import { BookIcon, DropIcon, DumbbellIcon, FlameIcon, HomeIcon, ListIcon, MenuIcon, MoonIcon, PostureIcon } from "./Icons";
import { LogoMark } from "./Logo";
import { PhotoPinProvider } from "./PhotoPin";
import { asset } from "@/lib/paths";

/** Minimal nav: Home (calendar + today's checklist), Workouts, More (everything else). */
const NAV: { href: string; label: string; full: string; id: string; Icon: (p: { size?: number }) => ReactNode }[] = [
  { href: "/", label: "Home", full: "Home", id: "home", Icon: HomeIcon },
  { href: "/workouts/", label: "Workouts", full: "Workouts", id: "workouts", Icon: DumbbellIcon },
  { href: "/streak/", label: "Streak", full: "Winning streak", id: "streak", Icon: FlameIcon },
  { href: "/water/", label: "Water", full: "Water", id: "water", Icon: DropIcon },
  { href: "/word/", label: "Word", full: "Word of the week", id: "word", Icon: BookIcon },
  { href: "/night/", label: "Night", full: "Night", id: "night", Icon: MoonIcon },
  { href: "/pray/", label: "Pray before I eat", full: "Pray before I eat", id: "pray", Icon: ListIcon },
  { href: "/posture/", label: "Posture", full: "Posture", id: "posture", Icon: PostureIcon },
  { href: "/more/", label: "More", full: "More", id: "more", Icon: MenuIcon },
];
const MORE_PATHS = ["/more", "/day", "/progress", "/settings", "/schedule", "/measures", "/checkin"];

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

/** In-app reminder scheduler: runs while JaxFit is open (see README for iOS limits). */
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
      for (const r of dueReminders(data, date, prev, min)) void notify("JaxFit", reminderNotifyText(r), r.id + date);
      for (const group of ["morning", "night"] as const) {
        if (!peptideReminderDue(data, date, min, group)) continue;
        const key = group === "night" ? "peptideReminderLastFiredNight" : "peptideReminderLastFired";
        // Mark first so a slow notification can't double-fire; once per day per group.
        update((d) => void (d[key] = date));
        void notify("JaxFit", PEPTIDE_REMINDER_TEXT, `peptide-log-${group}-${date}`, asset(`/day/?d=${date}&tab=peptides`)).then((shown) => {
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
    <ToastHost>
    <PhotoPinProvider>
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
      <Suspense fallback={<NavBar path={path} tab={null} />}>
        <NavWithTab path={path} />
      </Suspense>
    </div>
    </PhotoPinProvider>
    </ToastHost>
  );
}

function NavWithTab({ path }: { path: string }) {
  const tab = useSearchParams().get("tab");
  return <NavBar path={path} tab={tab} />;
}

function NavBar({ path, tab }: { path: string; tab: string | null }) {
  const p = path.replace(/^\/fit-jax/, "") || "/";
  const inWorkout = p.startsWith("/day") && tab === "workouts";
  return (
    <nav aria-label="Main" className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/85 backdrop-blur-xl">
      <ul className="mx-auto grid max-w-xl grid-cols-9 px-0 pt-0.5">
        {NAV.map(({ href, label, full, id, Icon }) => {
          const active =
            href === "/"
              ? p === "/"
              : href === "/workouts/"
                ? p.startsWith("/workouts") || inWorkout
                : href === "/more/"
                  ? !inWorkout && MORE_PATHS.some((m) => p.startsWith(m))
                  : p.startsWith(href.replace(/\/$/, ""));
          return (
            <li key={href}>
              <Link
                href={href}
                data-testid={`nav-${id}`}
                aria-label={full}
                className={`flex min-h-12 w-full flex-col items-center justify-center gap-0 rounded-md px-0 py-0.5 text-[8px] font-semibold leading-none tracking-tight ${active ? "text-accent-ink" : "text-muted"}`}
                aria-current={active ? "page" : undefined}
              >
                <Icon size={14} />
                <span className="max-w-full px-px text-center leading-[1.05] whitespace-normal">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
