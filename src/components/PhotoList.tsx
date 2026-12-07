"use client";
import { useMemo, useState } from "react";
import { getState, update, useAppData } from "@/lib/store";
import { shortDate, uid, weekStart } from "@/lib/dates";
import { compressImage, PHOTO_ACCEPT } from "@/lib/photos";
import { LockedPhoto } from "./PhotoPin";
import { getAdapter } from "@/lib/storage";
import { checkinBodyPhotos, checkinScalePhoto, monthBodyPhotos, photoLabel } from "@/lib/checkin";
import { TrashIcon } from "./Icons";
import type { PhotoAngle, PhotoMeta } from "@/lib/types";

export async function savePhoto(date: string, file: File, angle: PhotoAngle, opts: { label?: string; replace?: boolean; exactDate?: boolean } = {}) {
  const week = opts.exactDate ? date : weekStart(date);
  const blob = await compressImage(file);
  const id = uid();
  await getAdapter().putPhoto(id, blob);
  const old = opts.replace ? getState()?.photos.find((p) => p.date === week && p.angle === angle) : undefined;
  if (old) await getAdapter().deletePhoto(old.id);
  update((d) => {
    if (opts.replace) d.photos = d.photos.filter((p) => !(p.date === week && p.angle === angle));
    const meta: PhotoMeta = { id, date: week, angle, mime: blob.type || "image/jpeg", createdAt: new Date().toISOString() };
    if (opts.label?.trim()) meta.label = opts.label.trim().slice(0, 24);
    d.photos.push(meta);
  });
}

export async function removePhoto(meta: PhotoMeta) {
  if (!confirm("Delete this photo from this device?")) return;
  await getAdapter().deletePhoto(meta.id);
  update((d) => void (d.photos = d.photos.filter((x) => x.id !== meta.id)));
}

/** Camera + Library pickers (camera uses accept=image/* capture). */
export function Pickers({
  busy,
  onFile,
  onFiles,
  testKey,
  label,
  multiple = false,
}: {
  busy: boolean;
  onFile?: (f: File) => void;
  onFiles?: (files: File[]) => void;
  testKey: string;
  label: string;
  multiple?: boolean;
}) {
  const take = (files: File[]) => {
    if (!files.length) return;
    if (onFiles) onFiles(files);
    else if (onFile) onFile(files[0]);
  };
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    take(files);
  };
  const cls = `grid min-h-12 cursor-pointer place-items-center rounded-xl border border-line px-2 text-center text-sm font-semibold ${busy ? "opacity-50" : ""}`;
  return (
    <div className="grid grid-cols-2 gap-2">
      <label className={cls}>
        Camera
        <input type="file" accept="image/*" capture="environment" className="sr-only" disabled={busy} onChange={pick} data-testid={`checkin-camera-${testKey}`} aria-label={`${label} from camera`} />
      </label>
      <label className={cls}>
        Library
        <input type="file" accept="image/*" multiple={multiple || undefined} className="sr-only" disabled={busy} onChange={pick} data-testid={`checkin-file-${testKey}`} aria-label={`${label} from library`} />
      </label>
    </div>
  );
}

function Thumb({ meta, label, testId }: { meta: PhotoMeta; label: string; testId: string }) {
  return (
    <div data-testid={testId} className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-line bg-card-2">
      <LockedPhoto id={meta.id} alt={`${label} photo ${meta.date}`} className="h-full w-full object-cover" />
      <button aria-label={`Delete ${label} photo`} onClick={() => void removePhoto(meta)} className="absolute right-1 top-1 rounded-full bg-black/60 p-2 text-white" data-testid={`${testId}-delete`}>
        <TrashIcon size={14} />
      </button>
      <span className="absolute bottom-1 left-1 max-w-[90%] truncate rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold uppercase text-white">{label}</span>
    </div>
  );
}

/** Open-ended body photos for a week or a month, plus Add photo with Front / Side / Back / Other + optional label. New photos are stored on the week of `date`. */
export function BodyPhotos({
  date,
  scope = "week",
  listTestId = "checkin-photo-list",
  emptyTestId = "checkin-no-photos",
  emptyText,
}: {
  date: string;
  scope?: "week" | "month";
  listTestId?: string;
  emptyTestId?: string;
  emptyText?: string;
}) {
  const data = useAppData()!;
  const photos = scope === "month" ? monthBodyPhotos(data, date) : checkinBodyPhotos(data, date);
  const [adding, setAdding] = useState(false);
  const [angle, setAngle] = useState<PhotoAngle>("front");
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const onFile = async (f: File) => {
    setBusy(true);
    setErr("");
    try {
      await savePhoto(date, f, angle, { label: angle === "other" ? label : undefined });
      setAdding(false);
      setLabel("");
    } catch {
      setErr("Couldn't read that photo. Try another.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div data-testid={scope === "month" ? "monthly-pictures-list" : "checkin-photos-section"} className="space-y-3">
      {photos.length > 0 ? (
        <div className="grid grid-cols-3 gap-2" data-testid={listTestId}>
          {photos.map((p) => (
            <Thumb key={p.id} meta={p} label={photoLabel(p)} testId={`checkin-photo-${p.id}`} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted" data-testid={emptyTestId}>
          {emptyText ?? (scope === "month" ? "No body photos yet this month." : "No body photos yet this week.")}
        </p>
      )}
      {!adding ? (
        <button type="button" className="btn btn-primary min-h-12 w-full" onClick={() => setAdding(true)} data-testid="checkin-add-photo">
          Add photo
        </button>
      ) : (
        <div className="space-y-2 rounded-2xl border border-line bg-card-2 p-3" data-testid="checkin-add-panel">
          <p className="text-sm font-semibold">Which photo is this?</p>
          <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Photo angle">
            {(["front", "side", "back", "other"] as const).map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={angle === a}
                data-testid={`checkin-angle-${a}`}
                onClick={() => setAngle(a)}
                className={`min-h-11 rounded-xl border text-sm font-semibold capitalize ${angle === a ? "border-accent bg-accent text-on-accent" : "border-line"}`}
              >
                {a}
              </button>
            ))}
          </div>
          {angle === "other" && (
            <input className="field w-full" maxLength={24} placeholder="Label (optional)" value={label} onChange={(e) => setLabel(e.target.value)} data-testid="checkin-other-label" aria-label="Other photo label" />
          )}
          <Pickers busy={busy} onFile={(f) => void onFile(f)} testKey="body" label="Body photo" />
          <button type="button" className="min-h-11 w-full text-sm text-muted" onClick={() => setAdding(false)}>
            Cancel
          </button>
          {err && <p className="text-xs text-hot">{err}</p>}
        </div>
      )}
    </div>
  );
}

/** The single weekly scale readout slot (shared by Monday check-in Scale and the quick weekly log). */
export function ScalePhoto({ date }: { date: string }) {
  const data = useAppData()!;
  const meta = checkinScalePhoto(data, date);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const onFile = async (f: File) => {
    setBusy(true);
    setErr("");
    try {
      await savePhoto(date, f, "scale", { replace: true });
    } catch {
      setErr("Couldn't read that photo. Try another.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-2" data-testid="checkin-slot-scale" data-has-photo={!!meta}>
      <p className="text-sm font-semibold">Scale readout photo</p>
      <div className="max-w-[12rem]">
        {meta ? (
          <Thumb meta={meta} label="Scale" testId="checkin-scale-photo" />
        ) : (
          <div className="grid aspect-[3/4] place-items-center rounded-2xl border border-dashed border-line bg-card-2 text-center text-xs text-muted">
            <span>
              <span className="block text-2xl">＋</span>Scale
            </span>
          </div>
        )}
      </div>
      <Pickers busy={busy} onFile={(f) => void onFile(f)} testKey="scale" label="Scale photo" />
      {err && <p className="text-xs text-hot">{err}</p>}
    </div>
  );
}

const COMPARE_ANGLES: PhotoAngle[] = ["front", "side", "back"];

/** Side-by-side compare of front/side/back photos by week. Extra and "other" photos are ignored, not broken. */
export function PhotoCompare() {
  const data = useAppData()!;
  const weeks = useMemo(
    () => [...new Set(data.photos.filter((p) => p.angle !== "scale").map((p) => p.date))].sort().reverse(),
    [data.photos],
  );
  const [angle, setAngle] = useState<PhotoAngle>("front");
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const left = a || weeks[weeks.length - 1] || "";
  const right = b || weeks[0] || "";
  const find = (wk: string, ang: PhotoAngle) => data.photos.find((p) => p.date === wk && p.angle === ang);
  return (
    <div data-testid="photo-compare">
      {weeks.length < 1 ? (
        <p className="text-sm text-muted">Add photos over a few weeks to compare them side by side.</p>
      ) : (
        <>
          <div className="mb-3 flex gap-1 rounded-full bg-card-2 p-1">
            {COMPARE_ANGLES.map((x) => (
              <button key={x} onClick={() => setAngle(x)} className={`flex-1 rounded-full py-1.5 text-sm font-semibold capitalize ${angle === x ? "bg-accent text-on-accent" : "text-muted"}`}>
                {x}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              [left, setA],
              [right, setB],
            ].map(([wk, setter], i) => (
              <div key={i}>
                <select className="field mb-2 !py-1.5 text-sm" value={wk as string} onChange={(e) => (setter as (v: string) => void)(e.target.value)} aria-label={i ? "After week" : "Before week"}>
                  {weeks.map((w) => (
                    <option key={w} value={w}>
                      {shortDate(w)}
                    </option>
                  ))}
                </select>
                <div className="aspect-[3/4] overflow-hidden rounded-2xl bg-card-2">
                  {find(wk as string, angle) ? (
                    <LockedPhoto id={find(wk as string, angle)!.id} alt={`${angle} photo`} className="h-full w-full object-cover" />
                  ) : (
                    <p className="grid h-full place-items-center text-xs text-muted">No {angle} photo</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
