// Strict checks for everything the AI sends back. Anything that does not fit is refused.
import { z } from "zod";
import type { DraftExercise, DraftSet, Exercise, SavedSet, Unit } from "@/lib/logic/workout";
import { cleanUnit, type FoodItem } from "@/lib/logic/food";

const heardSet = z.strictObject({
  reps: z.number().int().min(1).max(1000).nullable(),
  weight: z.number().min(0).max(2000).nullable(),
  unit: z.enum(["kg", "lb"]),
});

export const workoutReplySchema = z.strictObject({
  exercises: z.array(z.strictObject({
    name: z.string().trim().min(1).max(60),
    matched_exercise_id: z.string().max(80).nullable(),
    bodyweight: z.boolean(),
    sets: z.array(heardSet).min(1).max(20),
  })).max(10),
  corrects_previous: z.boolean(),
  unclear: z.array(z.string().max(300)).max(10),
});
export type WorkoutReply = z.infer<typeof workoutReplySchema>;

export const mealReplySchema = z.strictObject({
  items: z.array(z.strictObject({
    name: z.string().trim().min(1).max(80),
    amount: z.number().positive().max(100000),
    unit: z.string().trim().max(20),
    grams_est: z.number().min(0).max(20000),
    protein_g: z.number().min(0).max(1000),
    carbs_g: z.number().min(0).max(2000).optional(),
    fat_g: z.number().min(0).max(2000).optional(),
    calories: z.number().min(0).max(20000),
    assumed: z.boolean(),
  })).max(30),
});
export type MealReply = z.infer<typeof mealReplySchema>;

export const foodNamesSchema = z.strictObject({ foods: z.array(z.string().trim().min(1).max(60)).max(12) });

/** What the workout screen receives: ready to review, never saved yet. */
export interface HeardExercise {
  exerciseId: string | null; // null = not in the list, the user picks or adds it
  name: string;
  sets: DraftSet[];
}
export interface HeardWorkout {
  exercises: HeardExercise[];
  correctsPrevious: boolean;
  unclear: string[];
}

export interface PreviousEntry {
  exerciseId: string | null;
  name: string;
  sets: DraftSet[];
}

export function readJson(reply: string): unknown {
  const text = reply.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(text);
}

/** Checks a workout reply and matches it to real exercises. Throws if the reply does not fit. */
export function checkWorkout(reply: string, known: Pick<Exercise, "id" | "name" | "bodyweight">[]): HeardWorkout {
  const data = workoutReplySchema.parse(readJson(reply));
  return {
    correctsPrevious: data.corrects_previous,
    unclear: data.unclear.filter((u) => u.trim()),
    exercises: data.exercises.map((e) => {
      // Never trust an id the model made up.
      const match = known.find((k) => k.id === e.matched_exercise_id) ?? known.find((k) => k.name.toLowerCase() === e.name.toLowerCase());
      const bodyweight = e.bodyweight || (match?.bodyweight ?? false);
      return {
        exerciseId: match?.id ?? null,
        name: match?.name ?? e.name,
        sets: e.sets.map((s) => ({
          reps: s.reps, weight: s.weight || null, unit: s.unit as Unit,
          bodyweight: bodyweight && !s.weight, // "push-ups with 10 kilo" is not just bodyweight
        })),
      };
    }),
  };
}

export function checkMeal(reply: string): FoodItem[] {
  return mealReplySchema.parse(readJson(reply)).items.map((i) => ({
    name: i.name, amount: i.amount, unit: cleanUnit(i.unit), grams: i.grams_est,
    protein_g: i.protein_g, carbs_g: i.carbs_g ?? null, fat_g: i.fat_g ?? null, calories: i.calories, assumed: i.assumed, source: "estimated",
  }));
}

export type { DraftExercise, SavedSet };
