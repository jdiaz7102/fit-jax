"use client";
import { useSyncExternalStore } from "react";
import { createDefaultData } from "./defaults";
import { emptyDay } from "./completion";
import { normalizeData } from "./normalize";
import { DATA_KEY, getAdapter, requestPersistence } from "./storage";
import type { AppData, DayLog } from "./types";

let state: AppData | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;
let dirty = false;

function emit() {
  for (const l of listeners) l();
}

export function loadStore(): Promise<void> {
  if (state) return Promise.resolve();
  if (!loading) {
    loading = (async () => {
      const raw = await getAdapter().loadData();
      state = raw ? normalizeData(raw) : createDefaultData();
      if (!raw || state.rev !== raw.rev) await getAdapter().saveData(state);
      void requestPersistence();
      emit();
    })();
  }
  return loading;
}

function persistSoon() {
  if (saveTimer) clearTimeout(saveTimer);
  // Short debounce keeps typing smooth; flushes on pagehide too.
  saveTimer = setTimeout(flush, 150);
}

export function flush() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  // Only write when something changed, so an idle tab never overwrites newer data from another tab.
  if (state && dirty) {
    dirty = false;
    void getAdapter().saveData(state);
  }
}

if (typeof window !== "undefined") {
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => document.visibilityState === "hidden" && flush());
  // Another tab/window saved: pick up its data (last write wins).
  window.addEventListener("storage", (e) => {
    if (e.key !== DATA_KEY || !e.newValue || dirty) return;
    try {
      state = normalizeData(JSON.parse(e.newValue));
      emit();
    } catch {}
  });
}

export function getState(): AppData | null {
  return state;
}

/** Immutable update: fn mutates a draft copy. */
export function update(fn: (draft: AppData) => void) {
  if (!state) return;
  const draft = structuredClone(state);
  fn(draft);
  state = draft;
  dirty = true;
  emit();
  persistSoon();
}

export function replaceAll(next: AppData) {
  state = normalizeData(next);
  dirty = true;
  emit();
  flush();
}

export function updateDay(date: string, fn: (day: DayLog, data: AppData) => void) {
  update((d) => {
    const day = d.days[date] ?? emptyDay();
    if (day.waterGoalOz == null) day.waterGoalOz = d.settings.waterGoalOz;
    fn(day, d);
    day.updatedAt = new Date().toISOString();
    d.days[date] = day;
  });
}

function subscribe(l: () => void) {
  listeners.add(l);
  void loadStore();
  return () => listeners.delete(l);
}

export function useAppData(): AppData | null {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => null,
  );
}
