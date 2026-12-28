"use client";

import { Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NumberBox } from "@/components/ui/number-box";
import type { DraftSet } from "@/lib/logic/workout";

/** One set. Every value can be typed over, and the set can be removed. Missing values are yellow. */
export function SetRow({ index, set, name, onChange, onRemove }: { index: number; set: DraftSet; name: string; onChange: (s: DraftSet) => void; onRemove: () => void }) {
  const about = `${name}, set ${index + 1}`;
  return (
    <li className="flex items-center gap-2 py-1">
      <span className="plate-number w-6 text-title text-iron-soft">{index + 1}</span>
      <NumberBox whole needed label={`${about}, reps`} className="w-16" value={set.reps} onChange={(reps) => onChange({ ...set, reps })} />
      <span className="text-small">reps</span>
      {set.bodyweight ? (
        <button type="button" className="min-h-tap flex-1 text-left font-semibold underline decoration-line decoration-2 underline-offset-4" aria-label={`${about}, bodyweight. Tap to add a weight`} onClick={() => onChange({ ...set, bodyweight: false })}>
          Bodyweight
        </button>
      ) : (
        <span className="flex flex-1 items-center gap-1">
          <NumberBox needed label={`${about}, weight`} className="w-20" value={set.weight} onChange={(weight) => onChange({ ...set, weight })} />
          <button type="button" className="min-h-tap px-1.5 font-semibold underline decoration-line decoration-2 underline-offset-4" aria-label={`${about}, unit ${set.unit}. Tap to change`} onClick={() => onChange({ ...set, unit: set.unit === "kg" ? "lb" : "kg" })}>
            {set.unit}
          </button>
        </span>
      )}
      <Button variant="plain" size="icon" aria-label={`Remove ${about}`} className="-mr-2 text-iron-soft" onClick={onRemove}><Trash2Icon className="size-5" /></Button>
    </li>
  );
}
