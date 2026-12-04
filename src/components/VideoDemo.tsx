"use client";
import { useState } from "react";
import { update } from "@/lib/store";
import { toEmbedUrl } from "@/lib/video";
import type { Exercise } from "@/lib/types";
import { PlayIcon } from "./Icons";

export default function VideoDemo({ workoutId, ex }: { workoutId: string; ex: Exercise }) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  const save = (url: string | undefined) =>
    update((d) => {
      const e = d.workouts.find((w) => w.id === workoutId)?.exercises.find((x) => x.id === ex.id);
      if (!e) return;
      if (url) {
        e.videoUrl = url;
        e.videoNote = "Added by you";
      } else {
        delete e.videoUrl;
        delete e.videoNote;
      }
    });

  if (editing || !ex.videoUrl) {
    return (
      <div className="mt-2 rounded-xl border border-dashed border-line p-2.5 text-xs" data-testid={`video-missing-${ex.id}`}>
        {!ex.videoUrl && !editing && (
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Demo video not added yet.</span>
            <button className="font-semibold text-accent-ink" onClick={() => setEditing(true)}>
              Add video link
            </button>
          </div>
        )}
        {editing && (
          <div className="space-y-2">
            <input
              className="field !py-1.5"
              placeholder="Paste a YouTube or Vimeo link"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setErr("");
              }}
            />
            {err && <p className="text-red-400">{err}</p>}
            <div className="flex gap-2">
              <button
                className="btn btn-primary !py-1 text-xs"
                onClick={() => {
                  const u = toEmbedUrl(text);
                  if (!u) return setErr("That doesn't look like a YouTube or Vimeo link.");
                  save(u);
                  setEditing(false);
                  setText("");
                }}
              >
                Save
              </button>
              {ex.videoUrl && (
                <button className="btn btn-danger !py-1 text-xs" onClick={() => (save(undefined), setEditing(false))}>
                  Remove video
                </button>
              )}
              <button className="btn btn-ghost !py-1 text-xs" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mt-2">
      <div className="flex items-center gap-3 text-xs">
        <button className="flex items-center gap-1 font-semibold text-accent-ink" onClick={() => setOpen((o) => !o)} data-testid={`video-toggle-${ex.id}`}>
          <PlayIcon size={16} /> {open ? "Hide demo" : "Watch demo"}
        </button>
        <button className="text-muted" onClick={() => setEditing(true)}>
          Change
        </button>
      </div>
      {open && (
        <div className="mt-2 overflow-hidden rounded-xl border border-line bg-black">
          <iframe
            className="aspect-video w-full"
            src={`${ex.videoUrl}${ex.videoUrl.includes("?") ? "&" : "?"}playsinline=1&rel=0&modestbranding=1`}
            title={`${ex.name} demonstration`}
            loading="lazy"
            allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
          {ex.videoNote && <p className="px-2 py-1 text-[11px] text-muted">{ex.videoNote}</p>}
        </div>
      )}
    </div>
  );
}
