import { fromKey } from "./dates";
import type { AppData, DayLog } from "./types";

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function isWeighInDay(data: AppData, date: string): boolean {
  return fromKey(date).getDay() === data.settings.weighInWeekday;
}

export function weighInDayName(data: AppData): string {
  return WEEKDAYS[data.settings.weighInWeekday] ?? "Monday";
}

export function weightDone(data: AppData, day: DayLog | undefined, date: string): boolean {
  return !!day?.weighInDone || (data.weights[date] ?? 0) > 0;
}

export function bodyFatDone(data: AppData, day: DayLog | undefined, date: string): boolean {
  return !!day?.bodyFatDone || (data.bodyFat[date] ?? 0) > 0;
}

/** Measurements are editable every day (daily mode) or on the weigh-in day (weekly mode, default). */
export function measurementsEditable(data: AppData, date: string): boolean {
  return data.settings.measurementMode === "daily" || isWeighInDay(data, date);
}
