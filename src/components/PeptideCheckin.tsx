"use client";
import { useState } from "react";
import { updateDay } from "@/lib/store";
import { fromKey } from "@/lib/dates";
import { CheckBox } from "./ui";
import {
  PEPTIDE_DAY_NAMES,
  PEPTIDE_SCHEDULE,
  PEPTIDE_SUPPS_ID,
  PEPTIDE_TOTALS,
  PEPTIDE_WEEK_ORDER,
  pepDayKeys,
  pepKey,
  type PepSlot,
} from "@/lib/peptideSchedule";
import type { DayLog } from "@/lib/types";

const SLOTS: { id: PepSlot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "night", label: "Night" },
];

/** Peptides row: tap the label to open today's peptide check-in; the checkbox still works on its own. */
export default function PeptideCheckin({ date, day }: { date: string; day: DayLog | undefined }) {
  const [open, setOpen] = useState(false);
  const [week, setWeek] = useState(false);
  const weekday = fromKey(date).getDay();
  const sched = PEPTIDE_SCHEDULE[weekday];
  const keys = pepDayKeys(weekday);
  const checks = day?.peptideSched ?? {};
  const itemDone = !!day?.life?.[PEPTIDE_SUPPS_ID];

  const toggleItem = (v: boolean) => updateDay(date, (d) => void (d.life = { ...(d.life ?? {}), [PEPTIDE_SUPPS_ID]: v }));
  const toggleKey = (k: string, v: boolean) =>
    updateDay(date, (d) => {
      const wasAll = keys.length > 0 && keys.every((x) => d.peptideSched?.[x]);
      const next = { ...(d.peptideSched ?? {}), [k]: v };
      if (!v) delete next[k];
      d.peptideSched = next;
      const allNow = keys.length > 0 && keys.every((x) => next[x]);
      if (allNow) d.life = { ...(d.life ?? {}), [PEPTIDE_SUPPS_ID]: true };
      else if (wasAll) d.life = { ...(d.life ?? {}), [PEPTIDE_SUPPS_ID]: false };
    });

  return (
    <div className="space-y-2" data-testid="peptide-checkin">
      <div
        data-testid={`life-${PEPTIDE_SUPPS_ID}`}
        data-checked={itemDone}
        className={`flex min-h-14 select-none items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors ${
          itemDone ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
        }`}
      >
        <label className="flex cursor-pointer items-center" aria-label="Peptides done">
          <input type="checkbox" className="peer sr-only" checked={itemDone} onChange={(e) => toggleItem(e.target.checked)} data-testid="peptide-item-check" />
          <CheckBox checked={itemDone} />
        </label>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          data-testid="peptide-open"
          className="min-w-0 flex-1 text-left"
        >
          <span className={`block text-[17px] font-semibold leading-tight ${itemDone ? "text-fg/80" : ""}`}>Peptides</span>
        </button>
        <span aria-hidden className="text-muted">{open ? "▾" : "▸"}</span>
      </div>
      {open && (
        <div className="rounded-2xl border border-line bg-card-2 p-3" data-testid="peptide-panel">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-accent-ink">{week ? "Full week" : PEPTIDE_DAY_NAMES[weekday]}</p>
            <button
              type="button"
              onClick={() => setWeek((w) => !w)}
              aria-pressed={week}
              data-testid="peptide-week-toggle"
              className="rounded-full border border-line px-3 py-1 text-xs font-semibold"
            >
              Full week
            </button>
          </div>
          {!week ? (
              <div className="space-y-3">
                {SLOTS.map((s) => (
                  <div key={s.id} data-testid={`peptide-slot-${s.id}`}>
                    <p className="mb-1 text-sm font-bold">{s.label}</p>
                    {sched[s.id].length === 0 ? (
                      <p className="text-sm text-muted" data-testid={`peptide-${s.id}-empty`}>
                        {s.id === "morning" ? "No morning doses today" : "No night doses today"}
                      </p>
                    ) : (
                    <ul className="space-y-1.5">
                      {sched[s.id].map((n) => {
                        const k = pepKey(s.id, n);
                        const on = !!checks[k];
                        return (
                          <li key={k}>
                            <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line px-3 py-2" data-testid={`peptide-${k}`} data-checked={on}>
                              <input type="checkbox" className="peer sr-only" checked={on} onChange={(e) => toggleKey(k, e.target.checked)} />
                              <CheckBox checked={on} />
                              <span className={`text-sm font-medium ${on ? "text-fg/80" : ""}`}>{n}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                    )}
                  </div>
                ))}
              </div>
          ) : (
            <div className="space-y-3" data-testid="peptide-week">
              {PEPTIDE_WEEK_ORDER.map((wd) => {
                const ds = PEPTIDE_SCHEDULE[wd];
                return (
                  <div key={wd}>
                    <p className="text-sm font-bold">{PEPTIDE_DAY_NAMES[wd]}</p>
                    {ds.morning.length + ds.night.length === 0 ? (
                      <p className="text-sm text-muted">No peptides scheduled.</p>
                    ) : (
                      SLOTS.filter((s) => ds[s.id].length > 0).map((s) => (
                        <p key={s.id} className="text-sm text-muted">
                          <span className="font-semibold text-fg">{s.label}:</span> {ds[s.id].join("; ")}
                        </p>
                      ))
                    )}
                  </div>
                );
              })}
              <div>
                <p className="text-sm font-bold">Weekly totals</p>
                <ul className="list-disc pl-5 text-sm text-muted">
                  {PEPTIDE_TOTALS.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
