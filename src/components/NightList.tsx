"use client";
import { updateDay, useAppData } from "@/lib/store";
import { activeLifeItems } from "@/lib/life";
import { LIFE_GROUPS } from "@/lib/defaults";
import { CheckBox } from "./ui";
import { LockIcon } from "./Icons";
import type { LifeItem } from "@/lib/types";

function Row({
  checked,
  onChange,
  label,
  sub,
  testId,
  privateItem,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  sub?: string;
  testId: string;
  privateItem?: boolean;
}) {
  return (
    <label
      data-testid={testId}
      data-checked={checked}
      className={`flex min-h-14 cursor-pointer select-none items-center gap-3 rounded-2xl border px-3 py-2.5 transition-colors active:scale-[0.99] ${
        checked ? "border-accent/60 bg-accent/10" : "border-line bg-card-2"
      }`}
    >
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <CheckBox checked={checked} />
      <span className="min-w-0 flex-1">
        <span className={`flex items-center gap-1.5 text-[17px] font-semibold leading-tight ${checked ? "text-fg/80" : ""}`}>
          {label}
          {privateItem && (
            <span role="img" aria-label="Private, only on this device" data-testid="private-lock">
              <LockIcon size={14} />
            </span>
          )}
        </span>
        {sub && <span className="mt-0.5 block text-xs text-muted">{sub}</span>}
      </span>
    </label>
  );
}

/** Daily Life items assigned to the Night group. They still count on Home totals. */
export default function NightList({ date, group = "night" }: { date: string; group?: string }) {
  const data = useAppData()!;
  const day = data.days[date];
  const items = activeLifeItems(data, date).filter((i) => i.group === group);
  const setLife = (id: string, v: boolean) => updateDay(date, (d) => void (d.life = { ...(d.life ?? {}), [id]: v }));
  if (!items.length) {
    return <p className="text-sm text-muted">Nothing on this list for today.</p>;
  }
  return (
    <div className="space-y-2" data-testid={`${group}-list`}>
      {items.map((item: LifeItem) => (
        <Row
          key={item.id}
          testId={`life-${item.id}`}
          label={item.label}
          sub={item.note}
          checked={!!day?.life?.[item.id]}
          onChange={(v) => setLife(item.id, v)}
          privateItem={item.private}
        />
      ))}
    </div>
  );
}

export const NIGHT_GROUP = LIFE_GROUPS.find((g) => g.id === "night");
