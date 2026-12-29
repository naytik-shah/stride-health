"use client";

import { ArrowDownIcon, ArrowUpIcon, PlusIcon, XIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteRoutine, saveRoutine } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import type { Routine } from "@/lib/data";
import { trySave } from "@/lib/client";
import type { Exercise } from "@/lib/logic/workout";
import { ExercisePicker } from "./exercise-picker";

export function RoutineEditor({ routine, exercises: given }: { routine: Routine | null; exercises: Exercise[] }) {
  const [id] = useState(() => routine?.id ?? crypto.randomUUID());
  const [name, setName] = useState(routine?.name ?? "");
  const [ids, setIds] = useState<string[]>(routine?.exerciseIds ?? []);
  const [added, setAdded] = useState<Exercise[]>([]);
  const [picking, setPicking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();
  const exercises = [...given, ...added.filter((a) => !given.some((g) => g.id === a.id))];
  const move = (i: number, by: number) => {
    const next = [...ids];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    setIds(next);
  };
  const run = (work: () => ReturnType<typeof saveRoutine>) => {
    if (busy) return;
    setProblem(null);
    start(async () => {
      const result = await trySave(work);
      if (result.ok) router.push("/workout");
      else { setProblem(result.message); setDeleting(false); }
    });
  };
  return (
    <>
      <div className="mat"><Field label="Routine name"><Input value={name} maxLength={60} placeholder="Leg day" onChange={(e) => setName(e.target.value)} /></Field></div>
      <section className="mat mt-gap">
        <h2 className="text-title">Exercises, in order</h2>
        {!ids.length && <p className="mt-1 text-iron-soft">Add the exercises you do on this day. Last time’s weights fill in by themselves.</p>}
        <ol className="mt-1 divide-y">
          {ids.map((x, i) => {
            const label = exercises.find((e) => e.id === x)?.name ?? "Exercise";
            return (
              <li key={x} className="flex min-h-14 items-center">
                <span className="min-w-0 flex-1 font-bold">{label}</span>
                <Button variant="plain" size="icon" disabled={i === 0} aria-label={`Move ${label} up`} onClick={() => move(i, -1)}><ArrowUpIcon className="size-5" /></Button>
                <Button variant="plain" size="icon" disabled={i === ids.length - 1} aria-label={`Move ${label} down`} onClick={() => move(i, 1)}><ArrowDownIcon className="size-5" /></Button>
                <Button variant="plain" size="icon" aria-label={`Remove ${label}`} onClick={() => setIds(ids.filter((y) => y !== x))}><XIcon className="size-5" /></Button>
              </li>
            );
          })}
        </ol>
        <Button variant="line" wide className="mt-3" onClick={() => setPicking(true)}><PlusIcon className="size-6" />Add exercise</Button>
      </section>
      <div className="mx-edge mt-4 space-y-2">
        {problem && <Notice>{problem}</Notice>}
        <Button variant="lift" size="big" wide disabled={busy} onClick={() => run(() => saveRoutine({ id, name, exerciseIds: ids }))}>{busy ? "Saving" : "Save routine"}</Button>
        {routine && <Button variant="quiet" wide className="text-live" onClick={() => setDeleting(true)}>Delete routine</Button>}
      </div>
      <ExercisePicker open={picking} exercises={exercises} onClose={() => setPicking(false)} onPick={(e) => {
        setAdded((list) => [...list, e]);
        setIds((list) => (list.includes(e.id) ? list : [...list, e.id]));
        setPicking(false);
      }} />
      <Sheet open={deleting} onClose={() => setDeleting(false)} title={`Delete ${name || "this routine"}?`} description="Workouts you already saved will stay.">
        <div className="grid gap-2">
          <Button variant="danger" size="big" disabled={busy} onClick={() => run(() => deleteRoutine(id))}>Delete routine</Button>
          <Button variant="line" size="big" onClick={() => setDeleting(false)}>Keep it</Button>
        </div>
      </Sheet>
    </>
  );
}
