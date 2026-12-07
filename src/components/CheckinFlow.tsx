"use client";
import { useEffect, useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { shortDate, uid, weekStart } from "@/lib/dates";
import { PhotoAreaGate } from "./PhotoPin";
import { checkinComplete, checkinMissing } from "@/lib/checkin";
import { BodyPhotos, ScalePhoto } from "./PhotoList";
import { displayToLb, lbToDisplay, validateBodyFat } from "@/lib/measures";
import { LockIcon } from "./Icons";
import { Card } from "./ui";
import type { MeasureEntry } from "@/lib/types";

type Section = "photos" | "scale";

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
