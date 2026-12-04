"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; message: string; undo?: () => void };
type Api = { showToast: (message: string, undo?: () => void) => void };

const Ctx = createContext<Api>({ showToast: () => {} });

export function useToast() {
  return useContext(Ctx);
}

/** Short-lived undo toast for non-destructive actions (add water, etc.). */
export function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const timer = useRef<number>(0);
  const showToast = useCallback((message: string, undo?: () => void) => {
    window.clearTimeout(timer.current);
    setToast({ id: Date.now(), message, undo });
    timer.current = window.setTimeout(() => setToast(null), 5000);
  }, []);
  const runUndo = () => {
    window.clearTimeout(timer.current);
    const fn = toast?.undo;
    setToast(null);
    fn?.();
  };
  return (
    <Ctx.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-50 mx-auto flex max-w-xl justify-center px-4">
          <div
            role="status"
            data-testid="undo-toast"
            className="pointer-events-auto flex min-h-12 items-center gap-3 rounded-2xl bg-fg px-4 py-2 text-sm font-semibold text-bg shadow-lg"
          >
            <span>{toast.message}</span>
            {toast.undo && (
              <button type="button" className="min-h-12 min-w-12 px-2 font-bold underline" data-testid="undo-toast-action" onClick={runUndo}>
                Undo
              </button>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
