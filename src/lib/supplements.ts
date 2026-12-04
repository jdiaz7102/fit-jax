import type { AppData, DayLog, Supplement } from "./types";

export type SuppGroup = "morning" | "night";

export function supplementGroup(s: Supplement): SuppGroup {
  return s.group === "night" || s.slot === "evening" || s.slot === "afternoon" ? "night" : "morning";
}

export function groupSupplements(data: AppData, group: SuppGroup): Supplement[] {
  return data.supplements.filter((s) => s.active && supplementGroup(s) === group);
}

export function supplementTaken(day: DayLog | undefined, id: string): boolean {
  return !!day?.supplements[id];
}

export function groupSuppProgress(data: AppData, day: DayLog | undefined, group: SuppGroup) {
  const list = groupSupplements(data, group);
  const done = list.filter((s) => supplementTaken(day, s.id)).length;
  return { done, total: list.length, taken: list.filter((s) => supplementTaken(day, s.id)).map((s) => s.name) };
}

export function anySupplementTaken(data: AppData, day: DayLog | undefined): boolean {
  return data.supplements.some((s) => supplementTaken(day, s.id));
}

export function supplementDaySummary(data: AppData, day: DayLog | undefined) {
  const morning = groupSuppProgress(data, day, "morning");
  const night = groupSuppProgress(data, day, "night");
  return {
    morning,
    night,
    done: morning.done + night.done,
    total: morning.total + night.total,
    taken: [...morning.taken, ...night.taken],
    any: morning.done + night.done > 0,
  };
}

export function applySuppGroupLog(data: AppData, day: DayLog | undefined, group: SuppGroup, taken: boolean): Record<string, boolean> {
  const next = { ...(day?.supplements ?? {}) };
  for (const s of groupSupplements(data, group)) next[s.id] = taken;
  return next;
}
