// Changes to the workout being done now. Each function returns a new draft.
import type { HeardWorkout } from "@/lib/ai/schemas";
import { workoutDraftSchema, type DraftSet, type WorkoutDraft } from "./workout";

export const readWorkoutDraft = (value: unknown): WorkoutDraft | null => workoutDraftSchema.safeParse(value).data ?? null;
export const workoutKey = (userId: string) => `setbolo:workout:${userId}`;

export function newDraft(id: string, now: Date, routine?: { id: string; name: string; exerciseIds: string[] }): WorkoutDraft {
  return {
    id, title: routine?.name ?? "Workout", routineId: routine?.id ?? null, startedAt: now.toISOString(), current: 0,
    exercises: (routine?.exerciseIds ?? []).map((exerciseId) => ({ exerciseId, sets: [] })),
  };
}

/** Goes to the exercise, adding it when it is not there yet. */
export function goTo(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  const at = draft.exercises.findIndex((e) => e.exerciseId === exerciseId);
  if (at >= 0) return { ...draft, current: at };
  return { ...draft, current: draft.exercises.length, exercises: [...draft.exercises, { exerciseId, sets: [] }] };
}

/** "Change" on an exercise that has no sets yet swaps it. In a routine it stays in the list, still to do. */
export function changeTo(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  const now = draft.exercises[draft.current];
  const isThere = draft.exercises.some((e) => e.exerciseId === exerciseId);
  if (!now || now.sets.length || draft.routineId || isThere) return goTo(draft, exerciseId);
  return { ...draft, exercises: draft.exercises.map((e, i) => (i === draft.current ? { exerciseId, sets: [] } : e)) };
}

export function setsOf(draft: WorkoutDraft, index: number, sets: DraftSet[]): WorkoutDraft {
  return { ...draft, exercises: draft.exercises.map((e, i) => (i === index ? { ...e, sets } : e)) };
}

export function removeExercise(draft: WorkoutDraft, index: number): WorkoutDraft {
  const exercises = draft.exercises.filter((_, i) => i !== index);
  const current = draft.current > index ? draft.current - 1 : draft.current;
  return { ...draft, exercises, current: Math.max(0, Math.min(current, exercises.length - 1)) };
}

/** Adds what the user confirmed. A correction replaces that exercise's sets, everything else is added after them. */
export function addHeard(draft: WorkoutDraft, heard: HeardWorkout): WorkoutDraft {
  let next = draft;
  for (const e of heard.exercises) {
    if (!e.exerciseId) continue;
    next = goTo(next, e.exerciseId);
    const before = next.exercises[next.current].sets;
    next = setsOf(next, next.current, heard.correctsPrevious ? e.sets : [...before, ...e.sets]);
  }
  return next;
}

/** True when today's exercises are different from the routine it started from. */
export function differsFromRoutine(draft: WorkoutDraft, routineIds: string[]): boolean {
  const done = [...new Set(draft.exercises.filter((e) => e.sets.length).map((e) => e.exerciseId))];
  return done.length > 0 && done.join("|") !== routineIds.join("|");
}
