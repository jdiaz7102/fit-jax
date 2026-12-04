"use client";
import { useEffect, useRef, useState } from "react";
import { updateDay, useAppData } from "@/lib/store";

/**
 * Workout notes for one date (workout or rest day): a plain text box that saves itself
 * on this device ~0.6s after you stop typing (and when you leave the box). No save button.
 */
export default function WorkoutNotes({ date, autoFocus = false, id = "workout-notes" }: { date: string; autoFocus?: boolean; id?: string }) {
  const data = useAppData()!;
  const stored = data.days[date]?.workoutNote ?? "";
  const [text, setText] = useState(stored);
  const [state, setState] = useState<"idle" | "typing" | "saved">("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<string | null>(null);

  // Different day, or changed elsewhere (another tab / import) while not typing: show the stored note.
  useEffect(() => {
    if (pending.current == null) setText(stored);
  }, [stored, date]);

  const save = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const v = pending.current;
    if (v == null) return;
    pending.current = null;
    updateDay(date, (d) => {
      if (v.trim()) d.workoutNote = v.slice(0, 5000);
      else delete d.workoutNote;
    });
    setState("saved");
  };

  useEffect(() => () => save(), [date]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="rounded-3xl border border-line bg-card p-4" aria-labelledby={`${id}-label`}>
      <div className="mb-2 flex items-center justify-between">
        <label id={`${id}-label`} htmlFor={id} className="font-display text-sm font-bold uppercase tracking-wider">
          Workout notes
        </label>
        <span className="text-xs text-muted" aria-live="polite" data-testid="workout-note-status">
          {state === "typing" ? "Saving…" : state === "saved" ? "Saved ✓" : ""}
        </span>
      </div>
      <textarea
        id={id}
        data-testid="workout-note"
        autoFocus={autoFocus}
        className="field min-h-28 text-base"
        placeholder="How did it feel? Energy, mood, anything."
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          pending.current = e.target.value;
          setState("typing");
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(save, 600);
        }}
        onBlur={save}
      />
    </section>
  );
}
