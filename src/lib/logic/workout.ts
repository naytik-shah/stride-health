import { z } from "zod";

export type Unit = "kg" | "lb";

export interface Exercise {
  id: string;
  name: string;
  other_names: string[];
  body_part: string;
  bodyweight: boolean;
  owner: string | null;
}

export interface SavedSet {
  reps: number;
  weight: number | null;
  unit: Unit;
  bodyweight: boolean;
}

/** While editing, reps and weight may still be empty. */
export interface DraftSet {
  reps: number | null;
  weight: number | null;
  unit: Unit;
  bodyweight: boolean;
}

export interface DraftExercise {
  exerciseId: string;
  sets: DraftSet[];
}

export type LastSets = Record<string, { finished_at: string; sets: SavedSet[] }>;

export function whatIsMissing(set: DraftSet): "reps" | "weight" | null {
  if (set.reps === null || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 1000) return "reps";
  if (!set.bodyweight && (set.weight === null || !(set.weight >= 0 && set.weight <= 2000))) return "weight";
  return null;
}

/**
 * What to show in the "next set" box.
 * Last time's set in the same position, then the set just done, then a sensible blank.
 */
export function prefillSet(last: SavedSet[] | undefined, done: DraftSet[], exercise: { bodyweight: boolean }): DraftSet {
  const from = last?.[done.length] ?? done[done.length - 1] ?? last?.[last.length - 1];
  if (from) return { reps: from.reps, weight: from.bodyweight ? null : from.weight, unit: from.unit, bodyweight: from.bodyweight };
  return { reps: null, weight: null, unit: "kg", bodyweight: exercise.bodyweight };
}

export function number(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** "3 x 15 at 40 kg", "15 at 25, 30, 35 kg", "15 at 25 kg, 12 at 30 kg", "3 x 20 bodyweight" */
export function describeSets(sets: SavedSet[]): string {
  if (!sets.length) return "";
  const load = (s: SavedSet) => (s.bodyweight ? "bodyweight" : `at ${number(s.weight ?? 0)} ${s.unit}`);
  const same = (key: (s: SavedSet) => unknown) => sets.every((s) => key(s) === key(sets[0]));
  if (same((s) => s.reps) && same(load)) return `${sets.length} x ${sets[0].reps} ${load(sets[0])}`;
  if (same((s) => s.reps) && same((s) => s.unit) && sets.every((s) => !s.bodyweight))
    return `${sets[0].reps} at ${sets.map((s) => number(s.weight ?? 0)).join(", ")} ${sets[0].unit}`;
  return sets.map((s) => `${s.reps} ${load(s)}`).join(", ");
}

/** The workout being done right now. Kept on the phone until it is saved. */
export const workoutDraftSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  routineId: z.uuid().nullable(),
  startedAt: z.string(),
  current: z.number().int(),
  exercises: z.array(z.object({
    exerciseId: z.string(),
    sets: z.array(z.object({
      reps: z.number().nullable(), weight: z.number().nullable(), unit: z.enum(["kg", "lb"]), bodyweight: z.boolean(),
    })),
  })),
});
export type WorkoutDraft = z.infer<typeof workoutDraftSchema>;

export const saveWorkoutSchema = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(60),
  routine_id: z.uuid().nullable(),
  started_at: z.iso.datetime(),
  finished_at: z.iso.datetime(),
  sets: z.array(z.object({
    exercise_id: z.string().min(1).max(80),
    exercise_order: z.number().int().min(0).max(99),
    set_order: z.number().int().min(0).max(99),
    reps: z.number().int().min(1).max(1000),
    weight: z.number().min(0).max(2000).nullable(),
    unit: z.enum(["kg", "lb"]),
    bodyweight: z.boolean(),
  }).refine((s) => s.bodyweight || s.weight !== null, "Weight is missing")).min(1).max(300),
});
export type SaveWorkout = z.infer<typeof saveWorkoutSchema>;

export function toSave(draft: WorkoutDraft, finishedAt: Date): SaveWorkout {
  const started = new Date(draft.startedAt);
  return {
    id: draft.id,
    title: draft.title.trim() || "Workout",
    routine_id: draft.routineId,
    started_at: (started > finishedAt ? finishedAt : started).toISOString(),
    finished_at: finishedAt.toISOString(),
    sets: draft.exercises.filter((e) => e.sets.length).flatMap((e, i) =>
      e.sets.map((s, j) => ({
        exercise_id: e.exerciseId, exercise_order: i, set_order: j,
        reps: s.reps as number, weight: s.bodyweight ? null : s.weight, unit: s.unit, bodyweight: s.bodyweight,
      }))),
  };
}
