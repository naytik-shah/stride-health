"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";

/**
 * "Start listening as soon as you can." Asked by ?speak=1 in the address (from the mic on another screen), or by `ask`.
 * `done` also takes speak=1 out of the address, so a refresh does not start the mic again.
 */
export function useSpeakNow() {
  const inAddress = useSearchParams().get("speak") === "1";
  const [asked, setAsked] = useState(false);
  const ask = useCallback(() => setAsked(true), []);
  const done = useCallback(() => {
    setAsked(false);
    if (new URLSearchParams(location.search).has("speak")) history.replaceState(null, "", location.pathname);
  }, []);
  return { speakNow: inAddress || asked, ask, done };
}
