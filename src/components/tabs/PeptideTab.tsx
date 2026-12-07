"use client";
import { useEffect, useRef, useState } from "react";
import { update, useAppData } from "@/lib/store";
import { fromKey, prettyDate, uid } from "@/lib/dates";
import type { PeptideEntry } from "@/lib/types";
import { Card, CheckBox } from "../ui";
import { LockIcon, TrashIcon } from "../Icons";
import { PEPTIDE_DAY_NAMES, PEPTIDE_SCHEDULE, type PepSlot } from "@/lib/peptideSchedule";

const UNITS = ["mg", "mcg", "IU", "mL", "units", "other"];
const SLOTS: { id: PepSlot; label: string }[] = [
  { id: "morning", label: "Morning" },
  { id: "night", label: "Night" },
];

function dupKey(e: Pick<PeptideEntry, "compound" | "date" | "time" | "amount">) {
  return `${e.date}|${e.time}|${e.compound}|${e.amount}`;
}

/** Newest first, collapsing exact duplicates (same compound, date, time, amount) in the display only. */
function visibleEntries(list: PeptideEntry[]) {
  const sorted = [...list].sort((a, b) => (b.date + b.time + b.createdAt).localeCompare(a.date + a.time + a.createdAt));
  const seen = new Set<string>();
  const out: PeptideEntry[] = [];
  for (const e of sorted) {
    const k = dupKey(e);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}

function entriesForDose(list: PeptideEntry[], date: string, label: string) {
  return list.filter((e) => e.date === date && (e.compound === label || e.amount === label));
}

export default function PeptideTab({ date }: { date: string }) {
  const data = useAppData()!;
  const weekday = fromKey(date).getDay();
  const sched = PEPTIDE_SCHEDULE[weekday] ?? { morning: [], night: [] };
  const blank = (): Omit<PeptideEntry, "id" | "createdAt"> => ({
    compound: data.peptideCompounds[0] ?? "",
    date,
    time: new Date().toTimeString().slice(0, 5),
    amount: "",
    unit: "mg",
    concentration: "",
    notes: "",
  });
  const [form, setForm] = useState(blank);
  const manualLock = useRef(false);
  const quickLock = useRef(false);

  useEffect(() => {
    setForm((f) => (f.date === date ? f : { ...f, date }));
  }, [date]);

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  const saveManual = () => {
    if (!form.compound || manualLock.current) return;
    manualLock.current = true;
    update((d) => void d.peptideEntries.push({ ...form, concentration: form.concentration || "", id: uid(), createdAt: new Date().toISOString() }));
    setForm({ ...blank(), compound: form.compound, unit: form.unit, date: form.date });
    window.setTimeout(() => {
      manualLock.current = false;
    }, 600);
  };

  const quickLogged = (label: string) => entriesForDose(data.peptideEntries, date, label);
  const quickLog = (label: string) => {
    if (quickLock.current) return;
    const existing = quickLogged(label);
    if (existing.length) {
      // Undo: remove the newest matching entry for this date and dose. Stored history otherwise stays.
      const id = [...existing].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0].id;
      update((d) => void (d.peptideEntries = d.peptideEntries.filter((e) => e.id !== id)));
      return;
    }
    quickLock.current = true;
    const time = new Date().toTimeString().slice(0, 5);
    update((d) =>
      void d.peptideEntries.push({
        id: uid(),
        compound: label,
        date,
        time,
        amount: label,
        unit: "",
        concentration: "",
        notes: "",
        createdAt: new Date().toISOString(),
      }),
    );
    window.setTimeout(() => {
      quickLock.current = false;
    }, 600);
  };

  const shown = visibleEntries(data.peptideEntries);
  const days = [...new Set(shown.map((e) => e.date))].sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-2xl border border-line bg-card-2 p-3 text-xs text-muted" data-testid="peptide-disclaimer">
        <LockIcon size={16} className="mt-0.5 shrink-0" />
        <p>Private personal log stored only on this device. It records what you enter; it is not medical advice and does not calculate or recommend doses.</p>
      </div>

      <Card title="New entry">
        <div className="grid grid-cols-2 gap-2">
          <label className="col-span-2 text-xs text-muted">
            Compound
            <select className="field mt-1" value={form.compound} onChange={(e) => set("compound", e.target.value)} data-testid="pep-compound">
              {data.peptideCompounds.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <label className="text-xs text-muted">
            Date
            <input type="date" className="field mt-1" value={form.date} onChange={(e) => set("date", e.target.value)} data-testid="pep-date" />
          </label>
          <label className="text-xs text-muted">
            Time
            <input type="time" className="field mt-1" value={form.time} onChange={(e) => set("time", e.target.value)} data-testid="pep-time" />
          </label>
          <label className="text-xs text-muted">
            Amount
            <input className="field mt-1" inputMode="decimal" value={form.amount} onChange={(e) => set("amount", e.target.value)} data-testid="pep-amount" />
          </label>
          <label className="text-xs text-muted">
            Unit
            <select className="field mt-1" value={form.unit} onChange={(e) => set("unit", e.target.value)} data-testid="pep-unit">
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 text-xs text-muted">
            Notes
            <textarea className="field mt-1 min-h-16" value={form.notes} onChange={(e) => set("notes", e.target.value)} data-testid="pep-notes" />
          </label>
        </div>
        <button type="button" className="btn btn-primary mt-3 w-full" data-testid="pep-save" onClick={saveManual}>
          Save
        </button>
      </Card>

      <div className="space-y-3" data-testid="pep-quick-log">
        <p className="px-1 text-xs font-bold uppercase tracking-widest text-muted">{PEPTIDE_DAY_NAMES[weekday]} scheduled doses</p>
        {SLOTS.map((s) => (
          <div key={s.id} className="rounded-3xl border border-line bg-card p-3" data-testid={`pep-quick-${s.id}`}>
            <p className="mb-2 text-sm font-bold">{s.label}</p>
            {sched[s.id].length === 0 ? (
              <p className="text-sm text-muted" data-testid={`pep-quick-${s.id}-empty`}>
                {s.id === "morning" ? "No morning doses" : "No night doses"}
              </p>
            ) : (
              <ul className="space-y-1.5">
                {sched[s.id].map((label, i) => {
                  const logged = quickLogged(label).length > 0;
                  return (
                    <li key={label}>
                      <button
                        type="button"
                        data-testid={`pep-quick-${s.id}-${i}`}
                        data-logged={logged}
                        onClick={() => quickLog(label)}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl border px-3 py-2 text-left text-sm font-medium ${
                          logged ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
                        }`}
                      >
                        <CheckBox checked={logged} />
                        <span className={`min-w-0 flex-1 ${logged ? "text-fg/80" : ""}`}>{label}</span>
                        {logged && <span className="shrink-0 text-xs font-semibold text-accent-ink">Undo</span>}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </div>

      <Card title="Saved entries">
        {shown.length ? (
          <div className="space-y-4" data-testid="pep-entry-list">
            {days.map((day) => (
              <div key={day} data-testid={`pep-day-${day}`}>
                <h3 className="mb-1 text-sm font-bold">{prettyDate(day)}</h3>
                <ul className="divide-y divide-line">
                  {shown
                    .filter((e) => e.date === day)
                    .map((e) => (
                      <li key={e.id} className="flex items-start justify-between gap-2 py-2.5 text-sm" data-testid="pep-entry">
                        <div className="min-w-0">
                          <p className="font-semibold">
                            {e.compound}{" "}
                            {e.amount && e.amount !== e.compound ? <span className="font-normal text-muted">· {e.amount}{e.unit ? ` ${e.unit}` : ""}</span> : e.unit ? <span className="font-normal text-muted">· {e.unit}</span> : null}
                          </p>
                          <p className="text-xs text-muted">
                            {e.time}
                            {e.concentration ? ` · ${e.concentration}` : ""}
                          </p>
                          {e.notes && <p className="mt-0.5 whitespace-pre-wrap text-xs">{e.notes}</p>}
                        </div>
                        <button
                          type="button"
                          aria-label="Delete entry"
                          data-testid={`pep-entry-delete-${e.id}`}
                          className="text-muted"
                          onClick={() => confirm("Delete this entry?") && update((d) => void (d.peptideEntries = d.peptideEntries.filter((x) => x.id !== e.id)))}
                        >
                          <TrashIcon size={18} />
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted" data-testid="pep-no-entries">
            No entries yet.
          </p>
        )}
      </Card>
    </div>
  );
}
