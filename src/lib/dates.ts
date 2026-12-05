// Local-date helpers. Dates are stored as YYYY-MM-DD in the device's local time zone.
export function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayKey(now: Date = new Date()): string {
  return toKey(now);
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isDateKey(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  return toKey(fromKey(s)) === s;
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export function monthGrid(year: number, month: number, weekStartsOn: 0 | 1 = 0): (string | null)[] {
  const first = new Date(year, month, 1);
  const days = new Date(year, month + 1, 0).getDate();
  const lead = (first.getDay() - weekStartsOn + 7) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let i = 1; i <= days; i++) cells.push(toKey(new Date(year, month, i)));
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function monthLabel(year: number, month: number) {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function prettyDate(key: string) {
  return fromKey(key).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

export function shortDate(key: string) {
  return fromKey(key).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Monday-based ISO-ish week start for weekly summaries */
export function weekStart(key: string): string {
  const d = fromKey(key);
  const diff = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - diff);
  return toKey(d);
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

/** Start of the week that contains `key`, using weekStartsOn (0 = Sunday, 1 = Monday). */
export function weekStartOn(key: string, weekStartsOn: 0 | 1 = 0): string {
  const diff = (fromKey(key).getDay() - weekStartsOn + 7) % 7;
  return addDays(key, -diff);
}

/** The date of `weekday` (0 = Sun … 6 = Sat) in the week that contains `from`. */
export function dateOfWeekday(from: string, weekday: number, weekStartsOn: 0 | 1 = 0): string {
  const start = weekStartOn(from, weekStartsOn);
  return addDays(start, (weekday - weekStartsOn + 7) % 7);
}

