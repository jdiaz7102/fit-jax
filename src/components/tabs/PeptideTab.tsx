"use client";
import { useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { shortDate, uid } from "@/lib/dates";
import { parseTable } from "@/lib/csv";
import type { PeptideEntry, PeptideGroup } from "@/lib/types";
import { applyGroupLog, groupCompounds, groupProgress, peptideLogged } from "@/lib/peptides";
import { Card, CheckBox, Toggle } from "../ui";
import LogSwitch from "../LogSwitch";
import { PEPTIDE_REMINDER_TEXT, peptideReminderTime } from "@/lib/reminders";
import { LockIcon, TrashIcon } from "../Icons";

const UNITS = ["mg", "mcg", "IU", "mL", "units", "other"];

export default function PeptideTab({ date }: { date: string }) {
  const data = useAppData()!;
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
  const [paste, setPaste] = useState("");
  const [title, setTitle] = useState("");
  const [showAll, setShowAll] = useState(false);
  const entries = [...data.peptideEntries]
    .filter((e) => showAll || e.date === date)
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="space-y-4">
      <LogSwitch date={date} current="peptides" />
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
            <input type="date" className="field mt-1" value={form.date} onChange={(e) => set("date", e.target.value)} />
          </label>
          <label className="text-xs text-muted">
            Time
            <input type="time" className="field mt-1" value={form.time} onChange={(e) => set("time", e.target.value)} />
          </label>
          <label className="text-xs text-muted">
            Amount
            <input className="field mt-1" inputMode="decimal" value={form.amount} onChange={(e) => set("amount", e.target.value)} data-testid="pep-amount" />
          </label>
          <label className="text-xs text-muted">
            Unit
            <select className="field mt-1" value={form.unit} onChange={(e) => set("unit", e.target.value)}>
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </label>
          <label className="col-span-2 text-xs text-muted">
            Concentration (as written on your label)
            <input className="field mt-1" value={form.concentration} onChange={(e) => set("concentration", e.target.value)} />
          </label>
          <label className="col-span-2 text-xs text-muted">
            Notes
            <textarea className="field mt-1 min-h-16" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
        </div>
        <button
          className="btn btn-primary mt-3 w-full"
          data-testid="pep-save"
          onClick={() => {
            if (!form.compound) return;
            update((d) => void d.peptideEntries.push({ ...form, id: uid(), createdAt: new Date().toISOString() }));
            setForm({ ...blank(), compound: form.compound, unit: form.unit });
          }}
        >
          Save to log
        </button>
      </Card>

      <Card
        title="Log"
        action={
          <button className="text-xs font-semibold text-accent-ink" onClick={() => setShowAll((s) => !s)}>
            {showAll ? "This day only" : "Show all"}
          </button>
        }
      >
        {entries.length ? (
          <ul className="divide-y divide-line">
            {entries.map((e) => (
              <li key={e.id} className="flex items-start justify-between gap-2 py-2.5 text-sm" data-testid="pep-entry">
                <div className="min-w-0">
                  <p className="font-semibold">
                    {e.compound} <span className="font-normal text-muted">· {e.amount} {e.unit}</span>
                  </p>
                  <p className="text-xs text-muted">
                    {shortDate(e.date)} {e.time}
                    {e.concentration ? ` · ${e.concentration}` : ""}
                  </p>
                  {e.notes && <p className="mt-0.5 whitespace-pre-wrap text-xs">{e.notes}</p>}
                </div>
                <button
                  aria-label="Delete entry"
                  className="text-muted"
                  onClick={() => confirm("Delete this entry?") && update((d) => void (d.peptideEntries = d.peptideEntries.filter((x) => x.id !== e.id)))}
                >
                  <TrashIcon size={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">No entries {showAll ? "yet" : "for this day"}.</p>
        )}
      </Card>

      <PeptideGroupsCard date={date} />

      <PeptideReminderCard />

      <Card title="My schedule (reference)">
        <p className="mb-2 text-xs text-muted">
          Paste your existing schedule as CSV or a table copied from a spreadsheet, or pick a .csv file. It&apos;s saved as a read-only reference: nothing is calculated or scheduled from it.
        </p>
        <input className="field mb-2" placeholder="Title (e.g. Current plan from my provider)" value={title} onChange={(e) => setTitle(e.target.value)} />
        <textarea className="field min-h-24 font-mono text-xs" placeholder={"Date,Compound,Amount,Unit,Notes\n..."} value={paste} onChange={(e) => setPaste(e.target.value)} data-testid="schedule-paste" />
        <div className="mt-2 flex gap-2">
          <label className="btn btn-ghost flex-1 cursor-pointer text-sm">
            Choose .csv
            <input
              type="file"
              accept=".csv,.tsv,.txt,text/csv,text/plain"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f && f.size < 1_000_000) {
                  setPaste(await f.text());
                  if (!title) setTitle(f.name.replace(/\.[^.]+$/, ""));
                }
              }}
            />
          </label>
          <button
            className="btn btn-primary flex-1 text-sm"
            data-testid="schedule-import"
            onClick={() => {
              const t = parseTable(paste);
              if (!t.headers.length) return;
              update((d) =>
                void d.scheduleRefs.unshift({ id: uid(), title: title.trim() || "Imported schedule", importedAt: new Date().toISOString(), headers: t.headers, rows: t.rows.slice(0, 500) }),
              );
              setPaste("");
              setTitle("");
            }}
          >
            Import as reference
          </button>
        </div>
        {data.scheduleRefs.map((s) => (
          <details key={s.id} className="mt-3 rounded-2xl border border-line bg-card-2 p-3">
            <summary className="cursor-pointer text-sm font-semibold">
              {s.title} <span className="font-normal text-muted">· {s.rows.length} rows · {shortDate(s.importedAt.slice(0, 10))}</span>
            </summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr>
                    {s.headers.map((h, i) => (
                      <th key={i} className="border-b border-line px-2 py-1 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {s.rows.map((r, i) => (
                    <tr key={i}>
                      {r.map((c, j) => (
                        <td key={j} className="border-b border-line/50 px-2 py-1">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="mt-2 text-xs text-red-400" onClick={() => confirm("Remove this reference?") && update((d) => void (d.scheduleRefs = d.scheduleRefs.filter((x) => x.id !== s.id)))}>
              Remove reference
            </button>
          </details>
        ))}
      </Card>
    </div>
  );
}

function PeptideReminderCard() {
  const data = useAppData()!;
  const supported = typeof window !== "undefined" && "Notification" in window;
  const [perm, setPerm] = useState<string>(supported ? Notification.permission : "unsupported");
  const [msg, setMsg] = useState("");
  const on = data.peptideReminderCompounds;

  const toggle = async (compound: string, v: boolean) => {
    setMsg("");
    if (v) {
      if (!supported) {
        setMsg("This browser can't show notifications. On iPhone, add FIT JAX to your Home Screen first (iOS 16.4+).");
        return;
      }
      let p = Notification.permission;
      if (p === "default") p = await Notification.requestPermission();
      setPerm(p);
      if (p !== "granted") {
        setMsg("Notifications are blocked for FIT JAX. Turn them on in iPhone Settings → Notifications → FIT JAX (or your browser's site settings), then try again.");
        return;
      }
    }
    update((d) => {
      d.peptideReminderCompounds = v ? [...new Set([...d.peptideReminderCompounds, compound])] : d.peptideReminderCompounds.filter((c) => c !== compound);
    });
  };

  return (
    <Card title="Log reminders" action={<span className="text-xs text-muted">{on.length ? "On" : "Off"}</span>}>
      <p className="mb-2 text-xs text-muted">
        Optional daily nudge to log, one per group. The notification only says &ldquo;{PEPTIDE_REMINDER_TEXT}&rdquo;, with no names or amounts. It fires once a day while FIT JAX is open.
      </p>
      {GROUPS.map((g) => (
        <div key={g.id} className="mt-2 rounded-2xl border border-line bg-card-2 p-3" data-testid={`pep-reminder-group-${g.id}`}>
          <label className="flex items-center justify-between gap-3 text-sm font-semibold">
            {g.label} reminder
            <input
              type="time"
              className="field !w-36 !py-1.5"
              data-testid={g.id === "morning" ? "pep-reminder-time" : "pep-reminder-time-night"}
              value={peptideReminderTime(data, g.id)}
              onChange={(e) =>
                e.target.value &&
                update((d) => {
                  if (g.id === "night") d.settings.nightPeptideReminderTime = e.target.value;
                  else d.settings.peptideReminderTime = e.target.value;
                })
              }
            />
          </label>
          <div className="mt-1 divide-y divide-line">
            {groupCompounds(data, g.id).map((c) => (
              <Toggle key={c} label={c} checked={on.includes(c)} onChange={(v) => void toggle(c, v)} testId={`pep-reminder-${c}`} />
            ))}
            {!groupCompounds(data, g.id).length && <p className="py-2 text-xs text-muted">No peptides in this group.</p>}
          </div>
        </div>
      ))}
      {perm === "denied" && !msg && <p className="mt-2 text-xs text-hot">Notifications are blocked for FIT JAX in your device settings, so reminders can&apos;t show.</p>}
      {msg && (
        <p className="mt-2 text-xs text-hot" data-testid="pep-reminder-msg">
          {msg}
        </p>
      )}
    </Card>
  );
}

const GROUPS: { id: PeptideGroup; label: string }[] = [
  { id: "morning", label: "Morning peptides" },
  { id: "night", label: "Night peptides" },
];

/** Morning / Night groups: daily checklist + add, rename, move and remove compounds. */
function PeptideGroupsCard({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const [adding, setAdding] = useState<Record<PeptideGroup, string>>({ morning: "", night: "" });
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const rename = (from: string, to: string) => {
    const n = to.trim().slice(0, 40);
    setEditing(null);
    if (!n || n === from || data.peptideCompounds.includes(n)) return;
    update((d) => {
      d.peptideCompounds = d.peptideCompounds.map((c) => (c === from ? n : c));
      d.peptideGroups[n] = d.peptideGroups[from] ?? "morning";
      delete d.peptideGroups[from];
      d.peptideReminderCompounds = d.peptideReminderCompounds.map((c) => (c === from ? n : c));
      // Past log entries keep the name they were saved with; today's checklist follows the rename.
      for (const dl of Object.values(d.days)) {
        if (dl.peptideChecks && from in dl.peptideChecks) {
          dl.peptideChecks[n] = dl.peptideChecks[from];
          delete dl.peptideChecks[from];
        }
      }
    });
  };

  return (
    <>
      {GROUPS.map((g) => {
        const list = groupCompounds(data, g.id);
        const prog = groupProgress(data, day, date, g.id);
        return (
          <Card key={g.id} title={g.label} action={<span className="text-xs text-muted" data-testid={`pep-group-progress-${g.id}`}>{prog.done}/{prog.total} logged</span>}>
            <ul className="space-y-2" data-testid={`pep-group-${g.id}`}>
              {list.map((c) => {
                const done = peptideLogged(data, day, date, c);
                return (
                  <li key={c} className={`flex items-center gap-2 rounded-2xl border px-3 py-2 ${done ? "border-accent/50 bg-accent/10" : "border-line bg-card-2"}`}>
                    {editing === c ? (
                      <input
                        autoFocus
                        className="field !py-1.5"
                        value={draft}
                        aria-label={`Rename ${c}`}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => rename(c, draft)}
                        onKeyDown={(e) => e.key === "Enter" && rename(c, draft)}
                      />
                    ) : (
                      <label className="flex flex-1 cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          className="peer sr-only"
                          checked={done}
                          data-testid={`pep-check-${c}`}
                          onChange={(e) => updateDay(date, (dl) => void (dl.peptideChecks = { ...(dl.peptideChecks ?? {}), [c]: e.target.checked }))}
                        />
                        <CheckBox checked={done} />
                        <span className="font-medium">{c}</span>
                      </label>
                    )}
                    <button className="min-h-12 min-w-12 px-3 text-sm text-muted" onClick={() => (setEditing(c), setDraft(c))} aria-label={`Rename ${c}`}>
                      Rename
                    </button>
                    <button
                      className="px-1 text-xs text-accent-ink"
                      data-testid={`pep-move-${c}`}
                      onClick={() => update((d) => void (d.peptideGroups[c] = g.id === "morning" ? "night" : "morning"))}
                      aria-label={`Move ${c} to ${g.id === "morning" ? "night" : "morning"}`}
                    >
                      {g.id === "morning" ? "→ Night" : "→ Morning"}
                    </button>
                    <button
                      className="text-muted"
                      aria-label={`Remove ${c}`}
                      onClick={() =>
                        confirm(`Remove ${c}? Past log entries are kept.`) &&
                        update((d) => {
                          d.peptideCompounds = d.peptideCompounds.filter((x) => x !== c);
                          delete d.peptideGroups[c];
                          d.peptideReminderCompounds = d.peptideReminderCompounds.filter((x) => x !== c);
                        })
                      }
                    >
                      <TrashIcon size={16} />
                    </button>
                  </li>
                );
              })}
              {!list.length && <li className="text-sm text-muted">No peptides in this group yet.</li>}
            </ul>
            {list.length > 0 && (
              <div className="mt-3">
                {prog.done === prog.total ? (
                  <div className="flex gap-2">
                    <p className="flex min-h-12 flex-1 items-center justify-center rounded-2xl border border-accent/50 bg-accent/10 text-sm font-semibold text-accent-ink" data-testid={`pep-all-taken-${g.id}`}>
                      All taken
                    </p>
                    <button
                      type="button"
                      className="btn btn-ghost min-h-12 flex-1"
                      data-testid={`pep-undo-all-${g.id}`}
                      onClick={() => updateDay(date, (dl, all) => void (dl.peptideChecks = applyGroupLog(all, dl, g.id, false)))}
                    >
                      Undo all
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-primary min-h-12 w-full"
                    data-testid={`pep-log-all-${g.id}`}
                    onClick={() => updateDay(date, (dl, all) => void (dl.peptideChecks = applyGroupLog(all, dl, g.id, true)))}
                  >
                    Log all taken
                  </button>
                )}
              </div>
            )}
            <div className="mt-3 flex gap-2">
              <input
                className="field"
                placeholder="Add a peptide"
                data-testid={`pep-add-${g.id}`}
                value={adding[g.id]}
                onChange={(e) => setAdding((a) => ({ ...a, [g.id]: e.target.value }))}
              />
              <button
                className="btn btn-ghost shrink-0"
                onClick={() => {
                  const n = adding[g.id].trim().slice(0, 40);
                  if (n && !data.peptideCompounds.includes(n))
                    update((d) => {
                      d.peptideCompounds.push(n);
                      d.peptideGroups[n] = g.id;
                    });
                  setAdding((a) => ({ ...a, [g.id]: "" }));
                }}
              >
                Add
              </button>
            </div>
          </Card>
        );
      })}
    </>
  );
}
