import { describe, expect, it } from "vitest";
import {
  BACKGROUND_LOCK_MS,
  clearPinRecord,
  forgotRemaining,
  forgotReadyAt,
  hashPin,
  hasPin,
  isFourDigitPin,
  LOCKOUT_AFTER,
  LOCKOUT_MS,
  PHOTO_PIN_KEY,
  PinSession,
  readPinRecord,
  RESET_WAIT_MS,
  verifyPin,
  writePinRecord,
  type PinStore,
} from "@/lib/photoPin";

function memStore(init: Record<string, string> = {}): PinStore {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
  };
}

describe("photo PIN hash and verify", () => {
  it("accepts only a 4-digit PIN", () => {
    expect(isFourDigitPin("2468")).toBe(true);
    expect(isFourDigitPin("0000")).toBe(true);
    expect(isFourDigitPin("246")).toBe(false);
    expect(isFourDigitPin("24680")).toBe(false);
    expect(isFourDigitPin("24a8")).toBe(false);
    expect(isFourDigitPin("")).toBe(false);
  });

  it("hashes with a salt and verifies the same PIN, rejecting a different one", async () => {
    const rec = await hashPin("2468");
    expect(rec.salt).toMatch(/^[0-9a-f]{32}$/);
    expect(rec.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rec.hash).not.toContain("2468");
    expect(rec.salt).not.toContain("2468");
    expect(await verifyPin("2468", rec)).toBe(true);
    expect(await verifyPin("1357", rec)).toBe(false);
    expect(await verifyPin("246", rec)).toBe(false);
  });

  it("uses a new salt each time so the same PIN does not produce the same hash", async () => {
    const a = await hashPin("2468");
    const b = await hashPin("2468");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
    expect(await verifyPin("2468", a)).toBe(true);
    expect(await verifyPin("2468", b)).toBe(true);
  });

  it("stores only salt and hash in its own key, and clear removes it", () => {
    const store = memStore();
    expect(hasPin(store)).toBe(false);
    writePinRecord({ salt: "ab", hash: "cd" }, store);
    expect(store.getItem(PHOTO_PIN_KEY)).toBe(JSON.stringify({ salt: "ab", hash: "cd" }));
    expect(readPinRecord(store)).toEqual({ salt: "ab", hash: "cd" });
    expect(hasPin(store)).toBe(true);
    clearPinRecord(store);
    expect(hasPin(store)).toBe(false);
    expect(store.getItem(PHOTO_PIN_KEY)).toBeNull();
  });

  it("ignores a corrupt stored record", () => {
    const store = memStore({ [PHOTO_PIN_KEY]: "{not json" });
    expect(readPinRecord(store)).toBeNull();
    const empty = memStore({ [PHOTO_PIN_KEY]: "{}" });
    expect(readPinRecord(empty)).toBeNull();
  });
});

describe("photo PIN lockout and background lock", () => {
  it("allows attempts until 3 failures, then enforces a 30-second wait", () => {
    const s = new PinSession();
    const t0 = 1_000_000;
    expect(s.canAttempt(t0)).toBe(true);
    s.fail(t0);
    s.fail(t0 + 10);
    expect(s.canAttempt(t0 + 20)).toBe(true);
    s.fail(t0 + 20);
    expect(s.canAttempt(t0 + 20)).toBe(false);
    expect(s.lockoutRemaining(t0 + 20)).toBe(LOCKOUT_MS);
    expect(s.lockoutRemaining(t0 + 20 + LOCKOUT_MS - 1)).toBe(1);
    expect(s.canAttempt(t0 + 20 + LOCKOUT_MS)).toBe(true);
    expect(LOCKOUT_AFTER).toBe(3);
  });

  it("resets the failure streak after a success", () => {
    const s = new PinSession();
    s.fail(0);
    s.fail(1);
    s.succeed();
    expect(s.unlocked).toBe(true);
    expect(s.failures).toBe(0);
    s.lock();
    s.fail(2);
    s.fail(3);
    expect(s.canAttempt(4)).toBe(true);
  });

  it("relocks after being hidden for more than one minute, but not before", () => {
    const s = new PinSession();
    s.succeed();
    s.onHidden(1000);
    s.onVisible(1000 + BACKGROUND_LOCK_MS);
    expect(s.unlocked).toBe(true);
    s.onHidden(2000);
    s.onVisible(2000 + BACKGROUND_LOCK_MS + 1);
    expect(s.unlocked).toBe(false);
  });

  it("does not start a background timer when already locked", () => {
    const s = new PinSession();
    s.onHidden(0);
    s.onVisible(BACKGROUND_LOCK_MS + 10);
    expect(s.unlocked).toBe(false);
    expect(s.hiddenAt).toBeNull();
  });
});

describe("forgot PIN wait", () => {
  it("is ready only after the 60-second wait", () => {
    const start = 5_000;
    expect(forgotReadyAt(start)).toBe(start + RESET_WAIT_MS);
    expect(forgotRemaining(start, start)).toBe(RESET_WAIT_MS);
    expect(forgotRemaining(start, start + RESET_WAIT_MS - 1)).toBe(1);
    expect(forgotRemaining(start, start + RESET_WAIT_MS)).toBe(0);
    expect(RESET_WAIT_MS).toBe(60_000);
  });
});
