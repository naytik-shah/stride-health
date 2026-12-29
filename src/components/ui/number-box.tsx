"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/** Accepts "42.5" and "42,5". Empty means "no number". */
export function readNumber(text: string): number | null {
  const n = Number(text.replace(",", ".").trim());
  return text.trim() && Number.isFinite(n) && n >= 0 ? n : null;
}

/** A number the user can type over. Shows yellow when a number is missing. `bare` hides the frame until it is tapped. */
export function NumberBox({ value, onChange, label, whole = false, needed = false, bare = false, className, onFocus, ...props }:
  Omit<React.ComponentProps<"input">, "value" | "onChange"> & {
    value: number | null; onChange: (value: number | null) => void; label: string; whole?: boolean; needed?: boolean; bare?: boolean;
  }) {
  const [text, setText] = React.useState<string | null>(null); // only while typing
  const shown = text ?? (value === null ? "" : String(value));
  return (
    <input
      inputMode={whole ? "numeric" : "decimal"}
      autoComplete="off"
      enterKeyHint="done"
      aria-label={label}
      aria-invalid={needed && value === null}
      value={shown}
      placeholder={needed ? "?" : ""}
      onFocus={(e) => { setText(shown); e.target.select(); onFocus?.(e); }}
      onBlur={() => setText(null)}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onChange={(e) => {
        const next = e.target.value.replace(whole ? /[^\d]/g : /[^\d.,]/g, "").slice(0, 7);
        setText(next);
        onChange(readNumber(next));
      }}
      className={cn(
        "min-w-0 rounded-corner border-2 text-center text-title text-iron focus:border-lift focus:bg-mat focus:outline-3 focus:outline-now",
        bare ? "min-h-tap border-transparent bg-transparent font-bold tabular-nums" : "min-h-14 border-lift bg-mat font-bold tabular-nums",
        "aria-invalid:border-lift aria-invalid:bg-flag aria-invalid:placeholder:text-iron",
        className,
      )}
      {...props}
    />
  );
}
