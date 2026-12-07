"use client";
import { useEffect, useState } from "react";
import { getState, update, updateDay, useAppData } from "@/lib/store";
import { shortDate, uid, weekStart } from "@/lib/dates";
import { compressImage, PHOTO_ACCEPT } from "@/lib/photos";
import { LockedPhoto, PhotoAreaGate } from "./PhotoPin";
import { getAdapter } from "@/lib/storage";
import { checkinBodyPhotos, checkinComplete, checkinMissing, checkinScalePhoto, photoLabel } from "@/lib/checkin";
import { displayToLb, lbToDisplay, validateBodyFat } from "@/lib/measures";
import { LockIcon, TrashIcon } from "./Icons";
import { Card } from "./ui";
import type { MeasureEntry, PhotoAngle, PhotoMeta } from "@/lib/types";

type Section = "photos" | "scale";

async function savePhoto(date: string, file: File, angle: PhotoAngle, opts: { label?: string; replace?: boolean }) {
  const week = weekStart(date);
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

async function removePhoto(meta: PhotoMeta) {
  if (!confirm("Delete this photo from this device?")) return;
  await getAdapter().deletePhoto(meta.id);
  update((d) => void (d.photos = d.photos.filter((x) => x.id !== meta.id)));
}

/** Camera + Library pickers (camera uses accept=image/* capture). */
function Pickers({ busy, onFile, testKey, label }: { busy: boolean; onFile: (f: File) => void; testKey: string; label: string }) {
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onFile(f);
    e.target.value = "";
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
        <input type="file" accept={PHOTO_ACCEPT} className="sr-only" disabled={busy} onChange={pick} data-testid={`checkin-file-${testKey}`} aria-label={`${label} from library`} />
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

/** Open-ended body photos: every photo for the week, plus Add photo with a picked angle (Front / Side / Back / Other + label). */
function BodyPhotos({ date }: { date: string }) {
  const data = useAppData()!;
  const photos = checkinBodyPhotos(data, date);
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
    <div data-testid="checkin-photos-section" className="space-y-3">
      {photos.length > 0 ? (
        <div className="grid grid-cols-3 gap-2" data-testid="checkin-photo-list">
          {photos.map((p) => (
            <Thumb key={p.id} meta={p} label={photoLabel(p)} testId={`checkin-photo-${p.id}`} />
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted" data-testid="checkin-no-photos">
          No body photos yet this week.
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

/** The single scale readout slot (replaces the previous scale photo). */
function ScalePhoto({ date }: { date: string }) {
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

function ScaleFields({ date }: { date: string }) {
  const data = useAppData()!;
  const unit = data.settings.measureWeightUnit;
  const week = weekStart(date);
  const entry = data.measureEntries.find((e) => e.kind === "weekly" && e.date === week);
  const [w, setW] = useState(entry?.weightLb != null ? String(lbToDisplay(entry.weightLb, unit)) : "");
  const [bf, setBf] = useState(entry?.bodyFat != null ? String(entry.bodyFat) : "");
  const [msg, setMsg] = useState("");

  const save = () => {
    const wn = w.trim() === "" ? null : Number(w);
    const bn = bf.trim() === "" ? null : Number(bf);
    if (wn == null && bn == null) return setMsg("Enter weight or body fat.");
    if (wn != null && (!Number.isFinite(wn) || wn <= 0)) return setMsg("Enter a valid weight.");
    if (bn != null) {
      const e = Number.isFinite(bn) ? validateBodyFat(bn) : "Enter a number for body fat.";
      if (e) return setMsg(e);
    }
    update((d) => {
      const cur = d.measureEntries.find((x) => x.kind === "weekly" && x.date === week);
      const weightLb = wn != null ? displayToLb(wn, unit) : null;
      if (cur) {
        cur.weightLb = weightLb;
        cur.bodyFat = bn;
      } else {
        const e: MeasureEntry = { id: uid(), kind: "weekly", date: week, weightLb, bodyFat: bn };
        d.measureEntries.push(e);
      }
    });
    setMsg("Saved.");
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs text-muted">
        Weight ({unit})
        <input className="field mt-1" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} data-testid="checkin-weight" />
      </label>
      <label className="block text-xs text-muted">
        Body fat %
        <input className="field mt-1" inputMode="decimal" value={bf} onChange={(e) => setBf(e.target.value)} data-testid="checkin-bf" />
      </label>
      <button type="button" className="btn btn-primary min-h-12 w-full" onClick={save} data-testid="checkin-scale-save">
        Save weight and body fat
      </button>
      {msg && (
        <p className="text-sm text-muted" data-testid="checkin-scale-msg" role="status">
          {msg}
        </p>
      )}
    </div>
  );
}

/** Monday check-in: two sections, Progress photos and Scale. Complete when body photos + scale photo are uploaded. */
export default function CheckinFlow({ date, initial = "photos" }: { date: string; initial?: Section }) {
  const data = useAppData()!;
  const [section, setSection] = useState<Section>(initial);
  const missing = checkinMissing(data, date);
  const complete = checkinComplete(data, date);
  const done = !!data.days[date]?.life?.["l-checkin"];

  // When everything is uploaded, tick the Monday check-in item on the Daily Life list.
  useEffect(() => {
    if (complete && !done) updateDay(date, (d) => void (d.life = { ...(d.life ?? {}), "l-checkin": true }));
  }, [complete, done, date]);

  return (
    <PhotoAreaGate>
      <Card title="Monday check-in" action={<span className="text-xs text-muted">Week of {shortDate(weekStart(date))}</span>}>
        <div className="mb-3 flex gap-1 rounded-full bg-card-2 p-1" role="tablist" aria-label="Check-in sections">
          {(["photos", "scale"] as const).map((s) => (
            <button
              key={s}
              role="tab"
              aria-selected={section === s}
              data-testid={`checkin-tab-${s}`}
              onClick={() => setSection(s)}
              className={`min-h-11 flex-1 rounded-full text-sm font-semibold ${section === s ? "bg-accent text-on-accent" : "text-muted"}`}
            >
              {s === "photos" ? "Progress photos" : "Scale"}
            </button>
          ))}
        </div>
        <p className="mb-3 flex items-center gap-1.5 text-xs text-muted">
          <LockIcon size={14} /> Photos stay on this device only (never uploaded).
        </p>
        {section === "photos" ? (
          <BodyPhotos date={date} />
        ) : (
          <div className="space-y-4" data-testid="checkin-scale-section">
            <ScalePhoto date={date} />
            <ScaleFields date={date} />
          </div>
        )}
        <div className={`mt-4 rounded-2xl border px-3 py-2.5 text-sm ${complete ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"}`} data-testid="checkin-status" data-complete={complete}>
          {complete ? (
            <span className="font-semibold">Monday check-in complete ✓</span>
          ) : (
            <span>
              <span className="font-semibold">Still missing:</span> {missing.join(", ")}
            </span>
          )}
        </div>
      </Card>
    </PhotoAreaGate>
  );
}
