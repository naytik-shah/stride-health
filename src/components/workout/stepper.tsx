"use client";

import { MinusIcon, PlusIcon } from "lucide-react";
import { NumberBox } from "@/components/ui/number-box";

/** Long numbers like 142.5 get smaller, so they always fit beside their unit. */
const sizeFor = (length: number) => (length <= 3 ? "text-[3.75rem]" : length === 4 ? "text-[3rem]" : length === 5 ? "text-[2.375rem]" : "text-[1.75rem]");

/** A big number with a minus and a plus, for thumbs. */
export function Stepper({ label, value, step, whole, onChange, children }: {
  label: string; value: number | null; step: number; whole?: boolean; onChange: (v: number | null) => void; children: React.ReactNode;
}) {
  const move = (by: number) => onChange(Math.max(whole ? 1 : 0, Math.round(((value ?? 0) + by) * 100) / 100));
  const button = "grid min-h-16 flex-1 place-items-center rounded-corner bg-lift-wash active:scale-[0.98]";
  const length = Math.max(1, String(value ?? "").length);
  return (
    <div className="min-w-0">
      <div className="flex h-18 items-baseline justify-center">
        <NumberBox bare whole={whole} label={label} value={value} placeholder="–" onChange={onChange} style={{ width: `calc(${length + 0.15}ch + 4px)` }} className={`plate-number h-18 min-w-12 leading-none ${sizeFor(length)}`} />
        {children}
      </div>
      <div className="mt-1 flex gap-1.5">
        <button type="button" className={button} aria-label={`Less ${label.toLowerCase()}`} onClick={() => move(-step)}><MinusIcon className="size-7" /></button>
        <button type="button" className={button} aria-label={`More ${label.toLowerCase()}`} onClick={() => move(step)}><PlusIcon className="size-7" /></button>
      </div>
    </div>
  );
}
