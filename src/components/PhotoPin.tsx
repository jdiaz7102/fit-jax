"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { LockIcon } from "./Icons";
import { usePhotoUrl } from "@/lib/photos";
import {
  clearPinRecord,
  forgotRemaining,
  hashPin,
  hasPin as storedHasPin,
  isFourDigitPin,
  PinSession,
  readPinRecord,
  verifyPin,
  writePinRecord,
} from "@/lib/photoPin";

const session = new PinSession();

type GateMode = "closed" | "create" | "unlock" | "change";

interface PhotoPinApi {
  unlocked: boolean;
  hasPin: boolean;
  openGate: () => void;
  closeGate: () => void;
  openCreate: () => void;
  openChange: () => void;
  lock: () => void;
  markCleared: () => void;
}

const PhotoPinContext = createContext<PhotoPinApi | null>(null);

export function usePhotoPin(): PhotoPinApi {
  const ctx = useContext(PhotoPinContext);
  if (!ctx) throw new Error("usePhotoPin must be used inside PhotoPinProvider");
  return ctx;
}

function pinError(a: string, b?: string): string | null {
  if (!isFourDigitPin(a)) return "Enter a 4-digit PIN.";
  if (b !== undefined && a !== b) return "Those PINs don't match.";
  return null;
}

export function PhotoPinProvider({ children }: { children: ReactNode }) {
  const [hasPin, setHasPin] = useState(() => storedHasPin());
  const [unlocked, setUnlocked] = useState(() => session.unlocked);
  const [gate, setGate] = useState<GateMode>("closed");
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [current, setCurrent] = useState("");
  const [error, setError] = useState("");
  const [lockoutMs, setLockoutMs] = useState(0);
  const [, bump] = useState(0);

  const refreshLockout = useCallback(() => {
    const left = session.lockoutRemaining();
    setLockoutMs(left);
    return left;
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "hidden") session.onHidden();
      else {
        session.onVisible();
        setUnlocked(session.unlocked);
        if (!session.unlocked) setGate((g) => (g === "change" ? "closed" : g));
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (lockoutMs <= 0) return;
    const id = window.setInterval(() => {
      if (refreshLockout() <= 0) bump((n) => n + 1);
    }, 250);
    return () => window.clearInterval(id);
  }, [lockoutMs, refreshLockout]);

  const resetForm = () => {
    setPin("");
    setConfirm("");
    setCurrent("");
    setError("");
  };

  const openGate = useCallback(() => {
    if (session.unlocked) return;
    resetForm();
    refreshLockout();
    setHasPin(storedHasPin());
    setGate(storedHasPin() ? "unlock" : "create");
  }, [refreshLockout]);

  const closeGate = useCallback(() => {
    setGate("closed");
    resetForm();
  }, []);

  const openChange = useCallback(() => {
    resetForm();
    refreshLockout();
    setGate("change");
  }, [refreshLockout]);

  const lock = useCallback(() => {
    session.lock();
    setUnlocked(false);
    setGate("closed");
  }, []);

  const markCleared = useCallback(() => {
    session.lock();
    setUnlocked(false);
    setHasPin(false);
  }, []);

  const api = useMemo<PhotoPinApi>(
    () => ({ unlocked, hasPin, openGate, closeGate, openCreate: () => { resetForm(); setGate("create"); }, openChange, lock, markCleared }),
    [unlocked, hasPin, openGate, closeGate, openChange, lock, markCleared],
  );

  const onCreate = async () => {
    const err = pinError(pin, confirm);
    if (err) return setError(err);
    writePinRecord(await hashPin(pin));
    session.succeed();
    setHasPin(true);
    setUnlocked(true);
    closeGate();
  };

  const onUnlock = async () => {
    if (!session.canAttempt()) {
      refreshLockout();
      return setError("Too many incorrect tries. Wait and try again.");
    }
    if (!isFourDigitPin(pin)) return setError("Enter a 4-digit PIN.");
    const rec = readPinRecord();
    if (!rec || !(await verifyPin(pin, rec))) {
      session.fail();
      refreshLockout();
      return setError(session.canAttempt() ? "That PIN is incorrect." : "Too many incorrect tries. Wait and try again.");
    }
    session.succeed();
    setUnlocked(true);
    closeGate();
  };

  const onChange = async () => {
    if (!session.canAttempt()) {
      refreshLockout();
      return setError("Too many incorrect tries. Wait and try again.");
    }
    if (!isFourDigitPin(current)) return setError("Enter your current 4-digit PIN.");
    const rec = readPinRecord();
    if (!rec || !(await verifyPin(current, rec))) {
      session.fail();
      refreshLockout();
      return setError(session.canAttempt() ? "That PIN is incorrect." : "Too many incorrect tries. Wait and try again.");
    }
    const err = pinError(pin, confirm);
    if (err) return setError(err);
    writePinRecord(await hashPin(pin));
    session.succeed();
    setHasPin(true);
    setUnlocked(true);
    closeGate();
  };

  const lockoutSec = Math.ceil(lockoutMs / 1000);
  const blocked = lockoutMs > 0;

  return (
    <PhotoPinContext.Provider value={api}>
      {children}
      {gate !== "closed" && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80 p-4" data-testid="photo-pin-dialog" role="dialog" aria-modal="true" aria-labelledby="photo-pin-title">
          <div className="w-full max-w-sm rounded-3xl border border-line bg-card p-4">
            <h2 id="photo-pin-title" className="font-display text-lg font-bold">
              {gate === "create" ? "Create a 4-digit PIN" : gate === "change" ? "Change PIN" : "Enter PIN"}
            </h2>
            <p className="mt-1 text-xs text-muted">This PIN hides your progress photos on this device.</p>
            {gate === "change" && (
              <label className="mt-3 block text-sm">
                Current PIN
                <input className="field mt-1" inputMode="numeric" autoComplete="off" maxLength={4} value={current} onChange={(e) => setCurrent(e.target.value.replace(/\D/g, "").slice(0, 4))} data-testid="photo-pin-current" />
              </label>
            )}
            <label className="mt-3 block text-sm">
              {gate === "unlock" ? "PIN" : "New PIN"}
              <input className="field mt-1" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))} data-testid="photo-pin-input" />
            </label>
            {gate !== "unlock" && (
              <label className="mt-3 block text-sm">
                Confirm PIN
                <input className="field mt-1" inputMode="numeric" autoComplete="off" maxLength={4} value={confirm} onChange={(e) => setConfirm(e.target.value.replace(/\D/g, "").slice(0, 4))} data-testid="photo-pin-confirm" />
              </label>
            )}
            {blocked && (
              <p className="mt-2 text-sm text-hot" data-testid="photo-pin-lockout">
                Try again in {lockoutSec} {lockoutSec === 1 ? "second" : "seconds"}.
              </p>
            )}
            {error && !blocked && (
              <p className="mt-2 text-sm text-hot" data-testid="photo-pin-error">{error}</p>
            )}
            {error && blocked && (
              <p className="mt-2 text-sm text-hot" data-testid="photo-pin-error">{error}</p>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" className="btn btn-ghost" onClick={closeGate} data-testid="photo-pin-dismiss">
                Not now
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={blocked}
                data-testid="photo-pin-submit"
                onClick={() => void (gate === "create" ? onCreate() : gate === "change" ? onChange() : onUnlock())}
              >
                {gate === "unlock" ? "Unlock" : "Save PIN"}
              </button>
            </div>
          </div>
        </div>
      )}
    </PhotoPinContext.Provider>
  );
}

/** Settings > Photo PIN. Rendered on the settings page. */
export function PhotoPinSettings() {
  const api = usePhotoPin();
  const has = api.hasPin;
  const [resetText, setResetText] = useState("");
  const [resetStarted, setResetStarted] = useState<number | null>(null);
  const [resetMs, setResetMs] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (resetStarted == null) return;
    const tick = () => setResetMs(forgotRemaining(resetStarted));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [resetStarted]);

  const beginForgot = () => {
    if (resetText !== "RESET") {
      setMsg("Type RESET to confirm.");
      return;
    }
    setMsg("");
    setResetStarted(Date.now());
  };

  const finishForgot = () => {
    if (resetStarted == null || forgotRemaining(resetStarted) > 0) return;
    clearPinRecord();
    api.markCleared();
    setResetText("");
    setResetStarted(null);
    setMsg("PIN cleared. Create a new PIN to lock your photos again.");
  };

  return (
    <section className="rounded-3xl border border-line bg-card p-4" data-testid="photo-pin-settings">
      <h2 className="font-display text-sm font-bold uppercase tracking-wider">Photo PIN</h2>
      <p className="mt-1 text-xs text-muted">Locks progress photos on this device. The PIN is stored only as a hash, and is not included in backups.</p>
      <div className="mt-3 space-y-2">
        {!has ? (
          <button type="button" className="btn btn-primary w-full" data-testid="photo-pin-create" onClick={api.openCreate}>
            Create PIN
          </button>
        ) : (
          <button type="button" className="btn btn-primary w-full" data-testid="photo-pin-change" onClick={api.openChange}>
            Change PIN
          </button>
        )}
        {has && (
          <div className="rounded-2xl border border-line p-3" data-testid="photo-pin-forgot">
            <p className="text-sm font-semibold">Forgot PIN</p>
            <p className="mt-1 text-xs text-muted">Type RESET, wait 60 seconds, then clear the PIN. Photos are not deleted.</p>
            <input className="field mt-2" value={resetText} onChange={(e) => setResetText(e.target.value)} placeholder="RESET" autoComplete="off" data-testid="photo-pin-reset-input" />
            {resetStarted == null ? (
              <button type="button" className="btn btn-ghost mt-2 w-full" data-testid="photo-pin-reset-start" onClick={beginForgot}>
                Start reset
              </button>
            ) : resetMs > 0 ? (
              <p className="mt-2 text-sm text-muted" data-testid="photo-pin-reset-wait">
                Wait {Math.ceil(resetMs / 1000)} seconds…
              </p>
            ) : (
              <button type="button" className="btn btn-danger mt-2 w-full" data-testid="photo-pin-reset-clear" onClick={finishForgot}>
                Clear PIN
              </button>
            )}
          </div>
        )}
      </div>
      {msg && <p className="mt-2 text-sm text-accent-ink" data-testid="photo-pin-settings-msg">{msg}</p>}
    </section>
  );
}

/** Auto-prompt when a progress photo area is opened and photos are still locked. */
export function PhotoAreaGate({ children }: { children: ReactNode }) {
  const { unlocked, openGate } = usePhotoPin();
  useEffect(() => {
    if (!unlocked) openGate();
  }, [unlocked, openGate]);
  return <>{children}</>;
}

export function LockedPhoto({
  id,
  alt,
  className,
  testId,
  onOpen,
}: {
  id?: string;
  alt: string;
  className?: string;
  testId?: string;
  onOpen?: () => void;
}) {
  const { unlocked, openGate } = usePhotoPin();
  const url = usePhotoUrl(unlocked ? id : undefined);
  if (!id) return null;
  if (!unlocked) {
    return (
      <button
        type="button"
        data-testid={testId ? `${testId}-locked` : "photo-locked"}
        onClick={openGate}
        className={`relative overflow-hidden bg-card-2 ${className ?? ""}`}
        aria-label="Unlock photos"
      >
        <span className="absolute inset-0 block bg-card-2 blur-md" aria-hidden />
        <span className="relative grid h-full w-full place-items-center text-muted">
          <LockIcon size={18} />
        </span>
      </button>
    );
  }
  if (!url) return <div className={`animate-pulse bg-card-2 ${className ?? ""}`} data-testid={testId ? `${testId}-loading` : undefined} />;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt={alt}
      className={className}
      data-testid={testId}
      onClick={onOpen}
    />
  );
}
