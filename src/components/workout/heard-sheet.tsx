"use client";

import { useState } from "react";
import { SpeakOrType } from "@/components/app/speak-or-type";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { whatIsMissing, type Exercise } from "@/lib/logic/workout";
import type { HeardWorkout } from "@/lib/ai/schemas";
import { ExercisePicker } from "./exercise-picker";
import { SetRow } from "./set-row";

/** What the AI understood. Nothing is added to the workout until the user confirms here. */
export function HeardSheet({ heard, said, exercises, draftKey, onChange, onConfirm, onClose, onNewExercise, onText }: {
  heard: HeardWorkout; said: string; exercises: Exercise[]; draftKey: string;
  onChange: (h: HeardWorkout) => void; onConfirm: () => void; onClose: () => void;
  onNewExercise: (e: Exercise) => void; onText: (text: string) => Promise<void>;
}) {
  const [picking, setPicking] = useState<number | null>(null);
  const [correcting, setCorrecting] = useState(false);
  const sets = heard.exercises.reduce((n, e) => n + e.sets.length, 0);
  const unnamed = heard.exercises.some((e) => !e.exerciseId);
  const missing = heard.exercises.some((e) => e.sets.some(whatIsMissing));
  const update = (i: number, change: Partial<HeardWorkout["exercises"][number]>) =>
    onChange({ ...heard, exercises: heard.exercises.map((e, j) => (j === i ? { ...e, ...change } : e)).filter((e) => e.sets.length) });

  return (
    <>
      <Sheet
        open
        onClose={onClose}
        title={heard.correctsPrevious ? "Change these sets?" : "Is this right?"}
        description={`You said “${said}”`}
        footer={
          <div className="space-y-2">
            {(unnamed || missing) && sets > 0 && (
              <p role="status" className="font-bold">{unnamed ? "Choose the exercise marked yellow." : "Fill the yellow boxes."}</p>
            )}
            {sets > 0 && (
              <Button variant="lift" size="big" wide disabled={unnamed || missing} onClick={onConfirm}>
                {heard.correctsPrevious ? "Yes, change them" : `Add ${sets} ${sets === 1 ? "set" : "sets"}`}
              </Button>
            )}
            <div className="flex justify-between">
              <Button variant="quiet" className="px-1" onClick={() => setCorrecting(!correcting)}>{correcting ? "Hide the mic" : "Say a correction"}</Button>
              <Button variant="quiet" className="px-1" onClick={onClose}>Throw away</Button>
            </div>
            {correcting && (
              <SpeakOrType purpose="workout" hint="Nahi, 45 kilo" draftKey={draftKey}
                onText={async (t) => { await onText(t); setCorrecting(false); }}
                manual={{ label: "Change it by hand above", go: () => setCorrecting(false) }} />
            )}
          </div>
        }
      >
        {heard.exercises.map((e, i) => (
          <section key={i} className="mb-gap rounded-corner-big bg-mat px-4 py-2">
            <button
              type="button"
              className={`min-h-tap w-full rounded-corner py-1 text-left text-title font-bold ${e.exerciseId ? "" : "border-2 border-lift bg-flag px-3"}`}
              onClick={() => setPicking(i)}
            >
              {e.name}
              <span className="block text-small font-normal">{e.exerciseId ? "Tap to change the exercise" : "Not in your list. Tap to choose or add it."}</span>
            </button>
            <ul className="divide-y">
              {e.sets.map((s, j) => (
                <SetRow key={j} index={j} name={e.name} set={s}
                  onChange={(next) => update(i, { sets: e.sets.map((x, k) => (k === j ? next : x)) })}
                  onRemove={() => update(i, { sets: e.sets.filter((_, k) => k !== j) })} />
              ))}
            </ul>
          </section>
        ))}
        {!heard.exercises.length && <Notice tone="flag">I did not find a set in that. Say the exercise, reps and weight, like “Teen set leg press, 15 reps, 40 kilo”.</Notice>}
        {heard.exercises.length > 0 && heard.unclear.length > 0 && (
          <Notice tone="flag" className="mt-2">Not sure about: {heard.unclear.join(", ")}</Notice>
        )}
      </Sheet>
      <ExercisePicker
        open={picking !== null}
        exercises={exercises}
        startWith={picking !== null && !heard.exercises[picking]?.exerciseId ? heard.exercises[picking]?.name : ""}
        onClose={() => setPicking(null)}
        onPick={(exercise) => {
          onNewExercise(exercise);
          update(picking!, { exerciseId: exercise.id, name: exercise.name });
          setPicking(null);
        }}
      />
    </>
  );
}
