"use client";
import { update, useAppData } from "@/lib/store";
import { Card, CheckBox } from "./ui";

/** One-time (not daily) to-dos. Checking one off persists and moves it to Done. */
export default function OneTimeTodos() {
  const data = useAppData()!;
  const todos = data.oneTimeTodos;
  if (!todos.length) return null;
  const open = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);
  const setDone = (id: string, v: boolean) =>
    update((d) => {
      const t = d.oneTimeTodos.find((x) => x.id === id);
      if (!t) return;
      t.done = v;
      if (v) t.doneAt = new Date().toISOString();
      else delete t.doneAt;
    });
  return (
    <div data-testid="one-time-todos">
    <Card title="One-time to-dos">
      {open.length === 0 && <p className="mb-2 text-sm text-muted">All caught up.</p>}
      <div className="space-y-2">
        {open.map((t) => (
          <label
            key={t.id}
            data-testid={`todo-${t.id}`}
            data-checked="false"
            className="flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-2xl border border-line bg-card-2 px-3 py-2.5"
          >
            <input type="checkbox" className="peer sr-only" checked={false} onChange={() => setDone(t.id, true)} />
            <CheckBox checked={false} />
            <span className="min-w-0 flex-1 font-semibold leading-tight">{t.label}</span>
          </label>
        ))}
      </div>
      {done.length > 0 && (
        <div className="mt-3" data-testid="one-time-todos-done">
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-muted">Done</p>
          <div className="space-y-2">
            {done.map((t) => (
              <label
                key={t.id}
                data-testid={`todo-${t.id}`}
                data-checked="true"
                className="flex min-h-12 cursor-pointer select-none items-center gap-3 rounded-2xl border border-accent/40 bg-accent/10 px-3 py-2.5"
              >
                <input type="checkbox" className="peer sr-only" checked={true} onChange={() => setDone(t.id, false)} />
                <CheckBox checked={true} />
                <span className="min-w-0 flex-1 font-semibold leading-tight text-fg/80">{t.label}</span>
              </label>
            ))}
          </div>
        </div>
      )}
    </Card>
    </div>
  );
}
