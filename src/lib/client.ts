"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useMemo, useSyncExternalStore } from "react";

export class CallFailed extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
  }
}

/** Calls one of our own /api routes. Always ends: with an answer, or with a message a person can read. */
export async function callApi<T>(path: string, body: FormData | object, seconds = 45): Promise<T> {
  const form = body instanceof FormData;
  let reply: Response;
  try {
    reply = await fetch(path, {
      method: "POST",
      body: form ? body : JSON.stringify(body),
      headers: form ? undefined : { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(seconds * 1000),
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError")
      throw new CallFailed("slow", "This is taking too long. Your internet may be slow.");
    throw new CallFailed("offline", "No internet right now.");
  }
  const data = await reply.json().catch(() => null);
  if (!reply.ok || data === null) throw new CallFailed(data?.code ?? "failed", data?.message ?? "That did not work. Try again.");
  return data as T;
}

/** Runs a save. A lost connection becomes a message instead of a crash. */
export async function trySave<T extends { ok: boolean }>(save: () => Promise<T>): Promise<T | { ok: false; message: string }> {
  try {
    return await save();
  } catch (error) {
    unstable_rethrow(error); // moving to the next screen is not an error
    return { ok: false, message: "Not saved: the internet dropped. Nothing is lost. Try again." };
  }
}

// ---------- Drafts kept on the phone, so a refresh or a dead signal loses nothing ----------

const memory = new Map<string, string>(); // used when the browser blocks or fills up its storage
const listeners = new Set<() => void>();
function read(key: string): string | null {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export function writeDraft(key: string, value: unknown) {
  const text = value === null ? null : JSON.stringify(value);
  try {
    if (text === null) localStorage.removeItem(key);
    else localStorage.setItem(key, text);
    memory.delete(key);
  } catch {
    if (text === null) memory.delete(key);
    else memory.set(key, text);
  }
  listeners.forEach((l) => l());
}
/** Removes every unfinished workout, meal and text from this phone. */
export function clearDrafts() {
  memory.clear();
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("setbolo:")) localStorage.removeItem(key);
  } catch {}
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Returns [value, set, ready]. `ready` is false for the first moment, before the phone's storage is read. */
export function useDraft<T>(key: string, check: (value: unknown) => T | null): [T | null, (value: T | null) => void, boolean] {
  const raw = useSyncExternalStore(subscribe, () => read(key), () => undefined);
  const value = useMemo(() => {
    if (!raw) return null;
    try {
      return check(JSON.parse(raw));
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- check never changes meaning
  }, [raw]);
  const set = useCallback((next: T | null) => writeDraft(key, next), [key]);
  return [value, set, raw !== undefined];
}
