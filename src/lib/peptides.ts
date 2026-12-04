import type { AppData, DayLog, PeptideGroup } from "./types";

export function peptideGroup(data: AppData, compound: string): PeptideGroup {
  return data.peptideGroups[compound] === "night" ? "night" : "morning";
}

export function groupCompounds(data: AppData, group: PeptideGroup): string[] {
  return data.peptideCompounds.filter((c) => peptideGroup(data, c) === group);
}

/** A peptide counts as logged for a day if it's ticked in the daily checklist or has a log entry that day. */
export function peptideLogged(data: AppData, day: DayLog | undefined, date: string, compound: string): boolean {
  if (day?.peptideChecks?.[compound]) return true;
  return data.peptideEntries.some((e) => e.date === date && e.compound === compound);
}

export function groupProgress(data: AppData, day: DayLog | undefined, date: string, group: PeptideGroup) {
  const list = groupCompounds(data, group);
  const done = list.filter((c) => peptideLogged(data, day, date, c)).length;
  return { done, total: list.length };
}

/**
 * Morning Routine "Peptides" item = the MORNING group's checklist (no separate flag):
 * done when every morning peptide is logged. With no morning peptides configured it
 * falls back to its own stored morning checkbox.
 */
export function morningPeptidesDone(data: AppData, day: DayLog | undefined, date: string): boolean {
  const { done, total } = groupProgress(data, day, date, "morning");
  if (total === 0) return !!day?.morning["m-peptides"];
  return done === total;
}
