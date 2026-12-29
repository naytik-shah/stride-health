"use client";

import { CheckIcon, TrophyIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { saveWorkout } from "@/app/actions";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Switch } from "@/components/ui/switch";
import type { Routine } from "@/lib/data";
import { trySave, useDraft } from "@/lib/client";
import { differsFromRoutine, readWorkoutDraft, removeExercise, setsOf, workoutKey } from "@/lib/logic/draft";
import { whatIsMissing, toSave, type Exercise, type WorkoutDraft } from "@/lib/logic/workout";
import { SetRow } from "./set-row";

export function ReviewScreen({ userId, exercises, routines }: { userId: string; exercises: Exercise[]; routines: Routine[] }) {
  const [draft, setDraft, ready] = useDraft<WorkoutDraft>(workoutKey(userId), readWorkoutDraft);
  const [saved, setSaved] = useState<{ title: string; exercises: number; sets: number; bests: string[] } | null>(null);
  const [alsoRoutine, setAlsoRoutine] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const sending = useRef(false);
  const finishedAt = useRef<Date | null>(null);
  const router = useRouter();

  if (saved)
    return (
      <>
        <TopBar title="Saved" colour="lift" />
        <section className="mat py-8" role="status">
          <span className="grid size-19 place-items-center rounded-full bg-lift text-on-colour ring-4 ring-inset ring-on-colour/35"><CheckIcon className="size-9" /></span>
          <h2 className="mt-4 text-title">{saved.title} is saved</h2>
          <p className="text-iron-soft">{saved.exercises} {saved.exercises === 1 ? "exercise" : "exercises"}, {saved.sets} {saved.sets === 1 ? "set" : "sets"}. These numbers will be ready next time.</p>
          {saved.bests.map((b) => <p key={b} className="mt-3 flex items-center gap-2 text-title font-bold"><TrophyIcon aria-hidden className="size-7 shrink-0 text-lift" />New best: {b}</p>)}
          <Button asChild size="big" wide className="mt-6"><Link href="/today">Go to home page</Link></Button>
        </section>
      </>
    );
  if (!ready) return <div role="status" className="bg-mat p-edge text-title font-bold text-iron-soft">Opening your workout</div>;

  const done = draft?.exercises.map((e, index) => ({ ...e, index })).filter((e) => e.sets.length) ?? [];
  if (!draft || !done.length)
    return (
      <>
        <TopBar title="Review" colour="lift" back="/workout" />
        <section className="mat py-8">
          <h2 className="text-title">There are no sets to save</h2>
          <p className="mb-5 text-iron-soft">Add a set first, then come back here.</p>
          <Button asChild variant="lift" size="big" wide><Link href="/workout">Go to workout</Link></Button>
        </section>
      </>
    );

  const sets = done.reduce((n, e) => n + e.sets.length, 0);
  const missing = done.some((e) => e.sets.some(whatIsMissing));
  const routine = routines.find((r) => r.id === draft.routineId);
  const offerRoutine = routine && differsFromRoutine(draft, routine.exerciseIds);

  const save = () => {
    if (sending.current) return; // second tap of a double tap
    sending.current = true;
    setProblem(null);
    finishedAt.current ??= new Date();
    start(async () => {
      const result = await trySave(() => saveWorkout(toSave(draft, finishedAt.current!), offerRoutine && alsoRoutine ? routine : null));
      sending.current = false;
      if (!result.ok) return setProblem(result.message);
      setSaved({ title: draft.title.trim() || "Workout", exercises: done.length, sets, bests: result.bests });
      setDraft(null);
      router.refresh();
      scrollTo({ top: 0 });
    });
  };

  return (
    <>
      <TopBar title="Check your workout" colour="lift" back="/workout" note={`${done.length} ${done.length === 1 ? "exercise" : "exercises"}, ${sets} ${sets === 1 ? "set" : "sets"}`} />
      <div className="mat">
        <Field label="Workout name"><Input value={draft.title} maxLength={60} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
      </div>
      <section className="mat mt-2 divide-y">
        {done.map((e) => {
          const name = exercises.find((x) => x.id === e.exerciseId)?.name ?? "Exercise";
          return (
            <div key={e.exerciseId} className="py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-title">{name}</h2>
                <Button variant="quiet" className="-mr-2 px-2 text-iron-soft" aria-label={`Remove ${name}`} onClick={() => setDraft(removeExercise(draft, e.index))}>Remove</Button>
              </div>
              <ul>
                {e.sets.map((s, i) => (
                  <SetRow key={i} index={i} set={s} name={name}
                    onChange={(next) => setDraft(setsOf(draft, e.index, e.sets.map((x, j) => (j === i ? next : x))))}
                    onRemove={() => setDraft(setsOf(draft, e.index, e.sets.filter((_, j) => j !== i)))} />
                ))}
              </ul>
            </div>
          );
        })}
      </section>
      {offerRoutine && (
        <label className="mat mt-2 flex items-center justify-between gap-4">
          <span><b className="block">Update the {routine.name} routine too</b><span className="text-small text-iron-soft">Today was different. Off keeps the routine as it was.</span></span>
          <Switch checked={alsoRoutine} onCheckedChange={setAlsoRoutine} />
        </label>
      )}
      <div className="mat mt-2 space-y-3">
        {problem && <Notice>{problem}</Notice>}
        {missing && <p className="font-semibold">Fill the yellow boxes to save.</p>}
        <Button variant="lift" size="big" wide disabled={busy || missing} onClick={save}>{busy ? "Saving" : "Save workout"}</Button>
      </div>
    </>
  );
}
