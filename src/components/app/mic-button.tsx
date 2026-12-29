"use client";

import { LoaderCircleIcon, MicIcon, SquareIcon } from "lucide-react";
import { useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const SLOT = "mic-slot";

/** The big orange mic. With a label it belongs to the bottom bar and stands out above it. */
export function MicButton({ state = "ready", label, onClick }: { state?: "ready" | "live" | "busy"; label?: string; onClick: () => void }) {
  const live = state === "live";
  const circle = (
    <span className={cn("relative grid shrink-0 place-items-center rounded-full transition-colors group-active:scale-[0.98]", label ? "size-20.5 border-6 border-floor bg-clip-padding" : "size-16", live ? "bg-live text-on-colour" : "bg-now text-iron")}>
      {live && <span aria-hidden className="ring-live absolute inset-0 rounded-full bg-live" />}
      {live ? <SquareIcon className="relative size-7 fill-current" /> : state === "busy" ? <LoaderCircleIcon className="size-8.5 animate-spin" /> : <MicIcon className="size-8.5" />}
    </span>
  );
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={state === "busy"}
      aria-label={live ? "Stop listening" : "Speak"}
      aria-pressed={live}
      className={cn("group flex shrink-0 flex-col items-center rounded-full", label && "absolute inset-x-0 -top-8.5 gap-1 rounded-corner-big")}
    >
      {circle}
      {label && <span className="text-small font-bold whitespace-nowrap text-on-colour">{label}</span>}
    </button>
  );
}

/** The middle of the bottom bar. What a screen puts here takes the place of the bar's own mic, so there is only ever one. */
export function MicSlot({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div id={SLOT} className="peer" />
      <div className="peer-[:not(:empty)]:hidden">{children}</div>
    </>
  );
}

const nothing = () => () => {};
export function InBar({ children }: { children: React.ReactNode }) {
  const slot = useSyncExternalStore(nothing, () => document.getElementById(SLOT), () => null);
  return slot && createPortal(children, slot);
}
