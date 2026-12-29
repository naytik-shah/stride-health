"use client";

/* eslint-disable @next/next/no-img-element -- small local photos, already the right size */
import { InfoIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { addExercise } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { trySave } from "@/lib/client";
import { EQUIPMENT, infoOf, photoOf, searchExercises } from "@/lib/logic/exercise-info";
import type { Exercise } from "@/lib/logic/workout";
import { cn } from "@/lib/utils";
import { ExerciseDetails } from "./exercise-details";

const ORDER = ["Legs", "Chest", "Back", "Shoulders", "Arms", "Core", "Full body", "Other"];
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

export function ExercisePicker({ open, exercises, startWith = "", onPick, onClose }: {
  open: boolean; exercises: Exercise[]; startWith?: string; onPick: (exercise: Exercise) => void; onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title="Choose an exercise" className="h-[88dvh]">
      {open && <PickerBody exercises={exercises} startWith={startWith} onPick={onPick} />}
    </Sheet>
  );
}

function PickerBody({ exercises, startWith, onPick }: { exercises: Exercise[]; startWith: string; onPick: (exercise: Exercise) => void }) {
  const [search, setSearch] = useState(startWith);
  const [part, setPart] = useState<string | null>(null);
  const [tool, setTool] = useState<string | null>(null);
  const [details, setDetails] = useState<Exercise | null>(null);
  const [newPart, setNewPart] = useState("Other");
  const [bodyweight, setBodyweight] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const words = plain(search);
  const found = searchExercises(exercises, search).filter((e) => (!part || e.body_part === part) && (!tool || (infoOf(e.id)?.equipment ?? (e.bodyweight ? "Bodyweight" : "")) === tool));
  const exact = exercises.some((e) => plain(e.name) === words);
  const parts = ORDER.filter((p) => exercises.some((e) => e.body_part === p));
  const chip = (on: boolean) => cn("min-h-tap shrink-0 rounded-full border-2 px-4 font-semibold", on ? "border-iron bg-iron text-on-colour" : "border-line bg-mat");

  if (details) return <ExerciseDetails exercise={details} onAdd={() => onPick(details)} onBack={() => setDetails(null)} />;
  return (
    <div className="space-y-3">
      <Input type="search" aria-label="Search exercises" placeholder="Search, or type a new name" value={search} maxLength={60} onChange={(e) => setSearch(e.target.value)} />
      <div className="-mx-edge flex gap-2 overflow-x-auto px-edge [scrollbar-width:none]">
        <button type="button" className={chip(!part)} aria-pressed={!part} onClick={() => setPart(null)}>All</button>
        {parts.map((p) => <button type="button" key={p} className={chip(part === p)} aria-pressed={part === p} onClick={() => setPart(part === p ? null : p)}>{p}</button>)}
      </div>
      <div className="-mx-edge flex gap-2 overflow-x-auto px-edge [scrollbar-width:none]" role="group" aria-label="Equipment">
        {EQUIPMENT.map((q) => <button type="button" key={q} className={chip(tool === q)} aria-pressed={tool === q} onClick={() => setTool(tool === q ? null : q)}>{q}</button>)}
      </div>
      {found.length > 0 && (
        <ul className="divide-y">
          {found.map((e) => {
            const about = infoOf(e.id);
            return (
              <li key={e.id} className="flex items-center gap-3 py-1.5">
                {about && (
                  <button type="button" aria-label={`How to do ${e.name}`} className="grid h-16 w-20 shrink-0 place-items-center overflow-hidden rounded-corner bg-floor" onClick={() => setDetails(e)}>
                    {about.photos ? <img src={photoOf(e.id, 1)} alt="" loading="lazy" decoding="async" width={80} height={64} className="h-full w-full object-cover" /> : <InfoIcon aria-hidden className="size-6" />}
                  </button>
                )}
                <button type="button" className="flex min-h-16 min-w-0 flex-1 flex-col justify-center text-left active:bg-floor" onClick={() => onPick(e)}>
                  <span className="font-semibold">{e.name}</span>
                  <span className="text-small text-iron-soft">{e.owner ? "Yours" : about ? `${about.muscle}, ${about.equipment.toLowerCase()}` : e.body_part}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!found.length && !words && <p className="py-4 text-iron-soft">Nothing matches. Tap the chosen filters again to clear them.</p>}
      {words && !exact && (
        <div className="space-y-3 rounded-corner bg-floor p-3">
          <p>{found.length ? "Not in the list?" : "This is not in the list."} Add it as your own exercise.</p>
          <div className="grid grid-cols-2 gap-2">
            <select aria-label="Body part" value={newPart} onChange={(e) => setNewPart(e.target.value)} className="min-h-tap rounded-corner border-2 border-line bg-mat px-2 text-body">
              {ORDER.map((p) => <option key={p}>{p}</option>)}
            </select>
            <button type="button" aria-pressed={bodyweight} className={cn(chip(bodyweight), "rounded-corner px-2")} onClick={() => setBodyweight(!bodyweight)}>Bodyweight</button>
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
