"use client";
import { useEffect, useMemo, useState } from "react";
import { prettyDate, todayKey } from "@/lib/dates";
import { monthKey } from "@/lib/measures";
import { useAppData } from "@/lib/store";
import type { PhotoMeta } from "@/lib/types";
import { LockedPhoto, usePhotoPin } from "./PhotoPin";
import { Pickers, removePhoto, savePhoto } from "./PhotoList";
import { photoLabel } from "@/lib/checkin";
import { ChevronRight, ImageIcon, LockIcon } from "./Icons";

/** Monthly pictures live on More: new photos use the "monthly" angle with the exact date; older month body photos still show. */
function includePhoto(p: PhotoMeta): boolean {
  if (p.angle === "scale") return false;
  if (p.angle === "monthly") return true;
  // Former Measures "Monthly pictures" used front/side/back/other body photos (week-keyed).
  return p.angle === "front" || p.angle === "side" || p.angle === "back" || p.angle === "other";
}

function monthLabel(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

/** Collapsible, PIN-gated Monthly photos. Reuses PhotoPin (hashed PIN, Change PIN, forgot-PIN RESET in Settings). */
export default function MonthlyPictures() {
  const data = useAppData()!;
  const { unlocked, openGate, openChange, lock } = usePhotoPin();
  const [open, setOpen] = useState(false);
  const [wantOpen, setWantOpen] = useState(false);
  const [date, setDate] = useState(todayKey());
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(0);
  const [err, setErr] = useState("");

  const photos = useMemo(
    () =>
      data.photos
        .filter(includePhoto)
        .filter((p) => p.date === date)
        .slice()
        .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)),
    [data.photos, date],
  );

  const groups = useMemo(() => {
    const map = new Map<string, PhotoMeta[]>();
    for (const p of photos) {
      const k = monthKey(p.date);
      const list = map.get(k) ?? [];
      list.push(p);
      map.set(k, list);
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [photos]);

  // Never show photos unless this box is both expanded and unlocked.
  const reveal = open && unlocked;

  useEffect(() => {
    if (wantOpen && unlocked) {
      setOpen(true);
      setWantOpen(false);
    }
  }, [wantOpen, unlocked]);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") {
        lock();
        setOpen(false);
        setWantOpen(false);
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [lock]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      setWantOpen(false);
      lock();
      return;
    }
    if (!unlocked) {
      setWantOpen(true);
      openGate();
      return;
    }
    setOpen(true);
  };

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    setErr("");
    setBusy(true);
    setAdding(files.length);
    try {
      // Sequential so iPhone doesn't spike memory compressing many images at once.
      for (const f of files) {
        await savePhoto(date, f, "monthly", { exactDate: true });
      }
    } catch {
      setErr("Couldn’t add that photo. Try another image.");
    } finally {
      setBusy(false);
      setAdding(0);
    }
  };

  return (
    <section className="life-group life-group-photos" data-testid="monthly-pictures">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={reveal}
        aria-controls="monthly-pictures-panel"
        data-testid="monthly-pictures-toggle"
        className="flex min-h-14 w-full items-center gap-3 px-3.5 py-3 text-left"
      >
        <span className="life-group-icon" aria-hidden>
          <ImageIcon size={22} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] font-semibold leading-tight" data-testid="monthly-pictures-title">
            Monthly photos
          </span>
          <span className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <LockIcon size={12} />
          </span>
        </span>
        <ChevronRight size={20} className={`shrink-0 text-muted transition-transform ${reveal ? "rotate-90" : ""}`} />
      </button>
      {reveal && (
        <div id="monthly-pictures-panel" className="space-y-3 px-3 pb-3" data-testid="monthly-pictures-panel">
          <p className="text-xs text-muted">Photos stay on this device only (never uploaded). Add as many as you want. Each photo keeps its date. Only photos for the selected date are shown.</p>
          <label className="block text-xs text-muted">
            Date
            <input type="date" className="field mt-1" value={date} data-testid="monthly-picture-date" onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <Pickers busy={busy} multiple onFiles={(files) => void onFiles(files)} testKey="monthly" label="Monthly photos" />
          {adding > 0 && (
            <p className="text-sm text-muted" data-testid="monthly-pictures-adding" role="status">
              Adding {adding} {adding === 1 ? "photo" : "photos"}
            </p>
          )}
          {err && (
            <p className="text-sm text-hot" data-testid="monthly-pictures-error">
              {err}
            </p>
          )}
          {groups.length === 0 ? (
            <p className="text-sm text-muted" data-testid="monthly-no-photos">
              No monthly photos for this date.
            </p>
          ) : (
            <div className="space-y-4" data-testid="monthly-photo-list">
              {groups.map(([ym, list]) => (
                <div key={ym} data-testid={`monthly-group-${ym}`}>
                  <h3 className="mb-2 text-sm font-bold">{monthLabel(ym)}</h3>
                  <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {list.map((p) => (
                      <li key={p.id} className="overflow-hidden rounded-2xl border border-line" data-testid={`monthly-photo-${p.id}`}>
                        <LockedPhoto id={p.id} alt={photoLabel(p)} className="aspect-square w-full object-cover" />
                        <div className="flex items-center justify-between gap-1 px-2 py-1.5">
                          <span className="min-w-0 truncate text-xs text-muted">
                            {prettyDate(p.date)}
                            {p.angle !== "monthly" ? ` · ${photoLabel(p)}` : ""}
                          </span>
                          <button type="button" className="shrink-0 text-xs font-semibold text-hot" data-testid={`monthly-photo-delete-${p.id}`} onClick={() => void removePhoto(p)}>
                            Delete
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="btn btn-ghost min-h-12 w-full" data-testid="monthly-pictures-change-pin" onClick={openChange}>
            Change PIN
          </button>
        </div>
      )}
    </section>
  );
}
