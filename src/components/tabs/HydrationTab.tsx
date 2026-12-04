"use client";
import Link from "next/link";
import { useState } from "react";
import { update, updateDay, useAppData } from "@/lib/store";
import { hydrationGoalMet, servingCount, waterGoal, waterOz } from "@/lib/completion";
import { formatTime } from "@/lib/reminders";
import { uid } from "@/lib/dates";
import { DropIcon, TrashIcon, BellIcon } from "../Icons";
import { Card, NumberField, Pill, ProgressBar } from "../ui";
import { useToast } from "../Toast";

export default function HydrationTab({ date }: { date: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const s = data.settings;
  const goal = waterGoal(data, day);
  const total = waterOz(day, s.servingOz);
  const count = servingCount(goal, s.servingOz);
  const met = hydrationGoalMet(data, day);
  const [custom, setCustom] = useState<number | null>(null);
  const { showToast } = useToast();
  const reminders = data.reminders.filter((r) => r.kind === "hydration").sort((a, b) => a.time.localeCompare(b.time));

  const addOz = (oz: number) => {
    if (!Number.isFinite(oz) || oz <= 0 || oz > 200) return;
    const id = uid();
    updateDay(date, (d) => d.waterExtras.push({ id, oz, at: new Date().toISOString() }));
    showToast(`Added ${oz} oz`, () => updateDay(date, (d) => void (d.waterExtras = d.waterExtras.filter((x) => x.id !== id))));
  };

  const toggleServing = (i: number) => {
    const turningOn = !day?.servings[i];
    updateDay(date, (d) => {
      const arr = [...d.servings];
      while (arr.length < count) arr.push(false);
      arr[i] = !arr[i];
      d.servings = arr;
    });
    const oz = s.servingOz;
    if (turningOn) {
      showToast(`Added ${oz} oz`, () =>
        updateDay(date, (d) => {
          const arr = [...d.servings];
          arr[i] = false;
          d.servings = arr;
        }),
      );
    } else {
      showToast(`Removed ${oz} oz`, () =>
        updateDay(date, (d) => {
          const arr = [...d.servings];
          while (arr.length < count) arr.push(false);
          arr[i] = true;
          d.servings = arr;
        }),
      );
    }
  };

  return (
    <div className="space-y-4">
      <Card className="bg-gradient-to-br from-card to-card-2">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">Water today</p>
            <p className="font-display text-5xl font-extrabold" data-testid="water-total">
              {total}
              <span className="text-xl text-muted"> / {goal} oz</span>
            </p>
          </div>
          {met ? <Pill tone="accent">Goal reached</Pill> : <Pill tone="hot">{Math.max(0, goal - total)} oz to go</Pill>}
        </div>
        <div className="mt-3">
          <ProgressBar value={total} max={goal} label="Hydration progress" />
        </div>
      </Card>

      <Card title={`${count} × ${s.servingOz} oz servings`}>
        <div className="grid grid-cols-5 gap-2" data-testid="servings">
          {Array.from({ length: count }, (_, i) => {
            const on = !!day?.servings[i];
            return (
              <button
                key={i}
                data-testid={`serving-${i + 1}`}
                aria-pressed={on}
                aria-label={`Serving ${i + 1}, ${s.servingOz} ounces${on ? ", done" : ""}`}
                onClick={() => toggleServing(i)}
                className={`flex min-h-12 min-w-12 aspect-square flex-col items-center justify-center rounded-2xl border text-sm font-bold transition-all active:scale-95 ${
                  on ? "border-accent bg-gradient-to-b from-accent to-accent-deep text-on-accent shadow-lg shadow-accent/20" : "border-line bg-card-2 text-muted"
                }`}
              >
                <DropIcon size={20} />
                {i + 1}
              </button>
            );
          })}
        </div>
      </Card>

      <button type="button" className="btn btn-primary min-h-14 w-full text-lg" data-testid="add-serving-oz" onClick={() => addOz(s.servingOz)}>
        +{s.servingOz} oz
      </button>

      <Card title="Custom amount">
        <div className="flex flex-wrap gap-2">
          {[4, 12, 16, 20, 32].filter((oz) => oz !== s.servingOz).map((oz) => (
            <button key={oz} className="btn btn-ghost min-h-12 !px-4" onClick={() => addOz(oz)}>
              +{oz} oz
            </button>
          ))}
        </div>
        <div className="mt-3 flex gap-2">
          <NumberField value={custom} onChange={setCustom} placeholder="Ounces" label="Custom ounces" testId="custom-oz" />
          <button
            className="btn btn-primary shrink-0"
            data-testid="add-custom-oz"
            onClick={() => {
              if (custom) addOz(custom);
              setCustom(null);
            }}
          >
            Add
          </button>
        </div>
        {!!day?.waterExtras.length && (
          <ul className="mt-3 divide-y divide-line text-sm">
            {day.waterExtras.map((e) => (
              <li key={e.id} className="flex items-center justify-between py-2">
                <span>
                  +{e.oz} oz <span className="text-muted">{new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
                </span>
                <button aria-label="Remove" className="text-muted min-h-12 min-w-12" onClick={() => {
                  const removed = e;
                  updateDay(date, (d) => void (d.waterExtras = d.waterExtras.filter((x) => x.id !== e.id)));
                  showToast(`Removed ${removed.oz} oz`, () => updateDay(date, (d) => d.waterExtras.push(removed)));
                }}>
                  <TrashIcon size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Daily goal">
        <div className="flex items-center gap-2">
          <NumberField
            value={goal}
            label="Water goal for this day (oz)"
            testId="day-water-goal"
            onChange={(v) => v && v > 0 && updateDay(date, (d) => void (d.waterGoalOz = Math.min(400, v)))}
          />
          <span className="text-muted">oz</span>
          <button className="btn btn-ghost shrink-0 text-sm" onClick={() => update((d) => void (d.settings.waterGoalOz = goal))}>
            Make default
          </button>
        </div>
        <p className="mt-2 text-xs text-muted">Changing this day&apos;s goal doesn&apos;t rewrite earlier days.</p>
      </Card>

      <Card title="Reminders" action={<BellIcon className="text-muted" size={18} />}>
        {met && <p className="mb-2 rounded-xl bg-accent/10 p-2 text-sm text-accent-ink">Goal reached: water reminders are paused for the rest of today.</p>}
        {!s.notificationsEnabled && (
          <p className="mb-2 text-sm text-muted">
            Notifications are off. <Link href="/settings/#notifications" className="text-accent-ink underline">Turn them on in Settings</Link>.
          </p>
        )}
        <ul className="flex flex-wrap gap-2">
          {reminders.map((r) => (
            <li key={r.id}>
              <button
                onClick={() => update((d) => void (d.reminders.find((x) => x.id === r.id)!.enabled = !r.enabled))}
                className={`rounded-full border px-3 py-1 text-sm ${r.enabled && !met ? "border-accent/50 bg-accent/10 text-fg" : "border-line text-muted line-through decoration-1"}`}
              >
                {formatTime(r.time)}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted">Tap a time to switch it on/off. Edit times in Settings → Hydration reminders.</p>
      </Card>
    </div>
  );
}
