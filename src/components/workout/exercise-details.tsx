/* eslint-disable @next/next/no-img-element -- small local photos, already the right size */
import { ChevronLeftIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { infoOf, photoOf } from "@/lib/logic/exercise-info";
import type { Exercise } from "@/lib/logic/workout";

/** Start and finish photos taking turns, three steps, and the muscles. */
export function ExerciseDetails({ exercise, onAdd, onBack }: { exercise: Exercise; onAdd: () => void; onBack: () => void }) {
  const about = infoOf(exercise.id);
  return (
    <div className="space-y-3">
      <button type="button" className="-ml-1 flex min-h-tap items-center font-semibold" onClick={onBack}><ChevronLeftIcon aria-hidden className="size-6" />All exercises</button>
      <h3 className="text-title">{exercise.name}</h3>
      {about?.photos && (
        <div className="relative overflow-hidden rounded-corner bg-floor motion-reduce:grid motion-reduce:grid-cols-2 motion-reduce:gap-1">
          <img src={photoOf(exercise.id, 0)} alt={`${exercise.name}, start`} className="max-h-72 w-full object-contain" />
          <img src={photoOf(exercise.id, 1)} alt={`${exercise.name}, finish`} className="swap-photo absolute inset-0 h-full w-full bg-floor object-contain motion-reduce:static motion-reduce:h-auto" />
        </div>
      )}
      {about && (
        <>
          <ol className="space-y-1.5">
            {about.steps.map((s, i) => <li key={s} className="flex gap-3"><b className="plate-number w-5 shrink-0 text-title">{i + 1}</b><span className="pt-0.5">{s}</span></li>)}
          </ol>
          <p><b>Muscles:</b> {[about.muscle, ...about.also].join(", ")}</p>
          <p><b>Equipment:</b> {about.equipment}</p>
        </>
      )}
      <Button variant="lift" size="big" wide onClick={onAdd}>Add this exercise</Button>
    </div>
  );
}
