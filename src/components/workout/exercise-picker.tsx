"use client";

import { SearchIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { addExercise } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { trySave } from "@/lib/client";
import { EQUIPMENT, infoOf, searchExercises } from "@/lib/logic/exercise-info";
import type { Exercise, LastSets } from "@/lib/logic/workout";
import { cn } from "@/lib/utils";

const ORDER = ["Legs", "Chest", "Back", "Shoulders", "Arms", "Core", "Full body", "Other"];
/** The heaviest set of last time, like "40 kg", or "12 reps" when no weight was used. */
function lastBest(sets: LastSets[string]["sets"] | undefined): string | null {
  if (!sets?.length) return null;
  const top = sets.reduce((a, b) => ((b.weight ?? 0) > (a.weight ?? 0) ? b : a));
  return top.bodyweight || !top.weight ? `${top.reps} reps` : `${top.weight} ${top.unit}`;
}
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

export function ExercisePicker({ open, exercises, last, startWith = "", onPick, onClose }: {
  open: boolean; exercises: Exercise[]; last?: LastSets; startWith?: string; onPick: (exercise: Exercise) => void; onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Choose an exercise" className="h-[88dvh]">
      {open && <PickerBody exercises={exercises} last={last} startWith={startWith} onPick={onPick} />}
    </Sheet>
  );
}

function PickerBody({ exercises, last, startWith, onPick }: { exercises: Exercise[]; last?: LastSets; startWith: string; onPick: (exercise: Exercise) => void }) {
  const [search, setSearch] = useState(startWith);
  const [part, setPart] = useState<string | null>(null);
  const [tool, setTool] = useState<string | null>(null);
  const [newPart, setNewPart] = useState("Other");
  const [bodyweight, setBodyweight] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const words = plain(search);
  const found = searchExercises(exercises, search).filter((e) => (!part || e.body_part === part) && (!tool || (infoOf(e.id)?.equipment ?? (e.bodyweight ? "Bodyweight" : "")) === tool));
  const exact = exercises.some((e) => plain(e.name) === words);
  const parts = ORDER.filter((p) => exercises.some((e) => e.body_part === p));
  const chip = (on: boolean) => cn("min-h-tap shrink-0 rounded-corner px-4.5 font-bold", on ? "bg-iron text-on-colour" : "bg-mat text-iron");

  return (
    <div className="space-y-3">
      <div className="relative">
        <SearchIcon aria-hidden className="pointer-events-none absolute inset-y-0 left-3.5 my-auto size-6 text-iron-soft" />
        <Input type="search" className="pl-12 [&::-webkit-search-cancel-button]:grayscale" aria-label="Search exercises" placeholder="Search, or type a new name" value={search} maxLength={60} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]">
        <button type="button" className={chip(!part)} aria-pressed={!part} onClick={() => setPart(null)}>All</button>
        {parts.map((p) => <button type="button" key={p} className={chip(part === p)} aria-pressed={part === p} onClick={() => setPart(part === p ? null : p)}>{p}</button>)}
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none]" role="group" aria-label="Equipment">
        {EQUIPMENT.map((q) => <button type="button" key={q} className={chip(tool === q)} aria-pressed={tool === q} onClick={() => setTool(tool === q ? null : q)}>{q}</button>)}
      </div>
      {found.length > 0 && (
        <ul className="divide-y rounded-corner-big bg-mat px-4">
          {found.map((e) => {
            const about = infoOf(e.id);
            const before = last && lastBest(last[e.id]?.sets);
            return (
              <li key={e.id}>
                <button type="button" className="flex min-h-16 w-full items-center justify-between gap-4 py-2.5 text-left active:scale-[0.98]" onClick={() => onPick(e)}>
                  <span className="min-w-0"><b className="block">{e.name}</b><span className="block text-small text-iron-soft">{e.owner ? "Yours" : about ? `${about.muscle}, ${about.equipment.toLowerCase()}` : e.body_part}</span></span>
                  {last && <span className="shrink-0 text-right"><b className="block">{before ?? "New"}</b><span className="block text-small text-iron-soft">{before ? "last time" : "to you"}</span></span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!found.length && !words && <p className="py-4 text-iron-soft">Nothing matches. Tap the chosen filters again to clear them.</p>}
      {words && !exact && (
        <div className="space-y-3 rounded-corner-big bg-mat p-4">
          <p>{found.length ? "Not in the list?" : "This is not in the list."} Add it as your own exercise.</p>
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Body part" value={newPart} onChange={(e) => setNewPart(e.target.value)} className="min-h-14 rounded-corner border-2 border-lift bg-mat px-3 text-body">
              {ORDER.map((p) => <option key={p}>{p}</option>)}
            </select>
            <button type="button" aria-pressed={bodyweight} className={cn("min-h-14 rounded-corner border-2 border-lift px-2 font-bold", bodyweight ? "bg-iron text-on-colour" : "bg-mat")} onClick={() => setBodyweight(!bodyweight)}>Bodyweight</button>
          </div>
          {problem && <Notice>{problem}</Notice>}
          <Button variant="lift" wide disabled={busy} className="whitespace-normal" onClick={() => start(async () => {
            setProblem(null);
            const result = await trySave(() => addExercise({ name: search, body_part: newPart, bodyweight }));
            if (result.ok && "exercise" in result) onPick(result.exercise);
            else if (!result.ok) setProblem(result.message);
          })}>
            {busy ? "Adding" : `Add “${search.trim()}”`}
          </Button>
        </div>
      )}
    </div>
  );
}
