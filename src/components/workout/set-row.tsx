"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NumberBox } from "@/components/ui/number-box";
import type { DraftSet } from "@/lib/logic/workout";

/** One set. Tap a number to type over it. The set can be removed. Missing values are yellow. */
export function SetRow({ index, set, name, onChange, onRemove }: { index: number; set: DraftSet; name: string; onChange: (s: DraftSet) => void; onRemove: () => void }) {
  const about = `${name}, set ${index + 1}`;
  return (
    <li className="flex min-h-14 items-center">
      <span className="w-4 shrink-0 text-iron-soft">{index + 1}</span>
      <NumberBox bare whole needed label={`${about}, reps`} className="w-15 pr-1 text-right aria-invalid:text-center" value={set.reps} onChange={(reps) => onChange({ ...set, reps })} />
      <span className="ml-1">reps</span>
      {set.bodyweight ? (
        <button type="button" className="min-h-tap flex-1 pl-5 text-left font-bold" aria-label={`${about}, bodyweight. Tap to add a weight`} onClick={() => onChange({ ...set, bodyweight: false })}>
          Bodyweight
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-center">
          <NumberBox bare needed label={`${about}, weight`} className="w-26 pr-1 text-right aria-invalid:ml-8 aria-invalid:w-18 aria-invalid:text-center" value={set.weight} onChange={(weight) => onChange({ ...set, weight })} />
          <button type="button" className="min-h-tap min-w-tap pl-1 text-left" aria-label={`${about}, unit ${set.unit}. Tap to change`} onClick={() => onChange({ ...set, unit: set.unit === "kg" ? "lb" : "kg" })}>
            {set.unit}
          </button>
        </span>
      )}
      <Button variant="plain" size="icon" aria-label={`Remove ${about}`} className="-mr-3 text-iron-soft" onClick={onRemove}><Trash2Icon className="size-6" /></Button>
    </li>
  );
}
