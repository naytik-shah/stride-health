"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { NumberBox } from "@/components/ui/number-box";

/** A big number with a minus and a plus, for thumbs. */
export function Stepper({ label, value, step, whole, onChange, children }: {
  label: string; value: number | null; step: number; whole?: boolean; onChange: (v: number | null) => void; children: React.ReactNode;
}) {
  const move = (by: number) => onChange(Math.max(whole ? 1 : 0, Math.round(((value ?? 0) + by) * 100) / 100));
  const button = "grid min-h-16 flex-1 place-items-center rounded-corner bg-floor active:bg-line";
  return (
    <div className="min-w-0">
      <NumberBox whole={whole} label={label} value={value} placeholder="–" onChange={onChange} className="h-18 w-full border-transparent bg-transparent text-[3.75rem] leading-none" />
      <div className="mb-1 flex min-h-8 items-center justify-center text-center">{children}</div>
      <div className="flex gap-2">
        <button type="button" className={button} aria-label={`Less ${label.toLowerCase()}`} onClick={() => move(-step)}><MinusIcon className="size-7" /></button>
        <button type="button" className={button} aria-label={`More ${label.toLowerCase()}`} onClick={() => move(step)}><PlusIcon className="size-7" /></button>
      </div>
    </div>
  );
}
