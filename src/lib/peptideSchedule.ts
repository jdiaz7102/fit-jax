export type PepSlot = "morning" | "night";

/** Jax's pasted weekly peptide schedule (0 = Sunday). Names and doses are exactly as pasted. */
export const PEPTIDE_SCHEDULE: Record<number, { morning: string[]; night: string[] }> = {
  0: { morning: ["Retatrutide 2 mg (50 units)"], night: ["BPC-157 1 mg (20 units)", "GHK-Cu 2.5 mg (10 units)"] },
  1: { morning: [], night: ["BPC-157 1 mg (20 units)", "GHK-Cu 2.5 mg (10 units)", "Ipamorelin 200 mcg (4 units)", "CJC - 200 mcg (4 Units)"] },
  2: { morning: ["MOTS-C 2.5 mg (50 units)"], night: ["TB-500 2 mg (40 units)", "Ipamorelin 200 mcg (4 units)", "CJC - 200 mcg (4 Units)"] },
  3: { morning: [], night: ["BPC-157 1 mg (20 units)", "GHK-Cu 2.5 mg (10 units)", "Ipamorelin 200 mcg (4 units)", "CJC - 200 mcg (4 Units)"] },
  4: { morning: [], night: ["TB-500 2 mg (40 units)", "Ipamorelin 200 mcg (4 units)", "CJC - 200 mcg (4 Units)"] },
  5: { morning: ["MOTS-C 2.5 mg (50 units)"], night: ["BPC-157 1 mg (20 units)", "GHK-Cu 2.5 mg (10 units)", "Ipamorelin 200 mcg (4 units)", "CJC - 200 mcg (4 Units)"] },
  6: { morning: [], night: [] },
};

export const PEPTIDE_WEEK_ORDER = [0, 1, 2, 3, 4, 5, 6];
export const PEPTIDE_DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Weekly totals as Jax listed them. */
export const PEPTIDE_TOTALS = [
  "Retatrutide: 50 units once weekly",
  "BPC-157: 20 units × 4/week",
  "GHK-Cu: 10 units × 4/week",
  "TB-500: 40 units × 2/week",
  "MOTS-C: 50 units × 2/week",
  "Ipamorelin: 4 units × 5/week",
  "CJC-1295 - 4 units × 5/week",
];

export const PEPTIDE_SUPPS_ID = "l-peptide-supps";

export const pepKey = (slot: PepSlot, name: string) => `${slot}:${name}`;

export function pepDayKeys(weekday: number): string[] {
  const d = PEPTIDE_SCHEDULE[weekday] ?? { morning: [], night: [] };
  return [...d.morning.map((n) => pepKey("morning", n)), ...d.night.map((n) => pepKey("night", n))];
}
