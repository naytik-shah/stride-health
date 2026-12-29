// Muscles, equipment, short steps and photos for the built-in exercises.
// Photos, muscles and equipment: github.com/yuhonas/free-exercise-db (public domain). Steps are our own short words.
import info from "./exercise-info.json";
import type { Exercise } from "./workout";

export interface ExerciseInfo { equipment: string; muscle: string; also: string[]; steps: string[]; photos: boolean }
export const EQUIPMENT = ["Machine", "Cable", "Barbell", "Dumbbell", "Bodyweight"] as const;

export const infoOf = (id: string): ExerciseInfo | null => (info as Record<string, ExerciseInfo>)[id] ?? null;
export const photoOf = (id: string, step: 0 | 1) => `/exercises/${id}-${step}.webp`;

// Other words people use for the same thing.
const ALSO: Record<string, string> = {
  Cable: "cable pulley rope", Machine: "machine", Barbell: "barbell rod bar", Dumbbell: "dumbbell dumbell db", Bodyweight: "bodyweight home no equipment",
  Legs: "legs leg thigh thighs", Chest: "chest", Back: "back lats", Shoulders: "shoulders shoulder", Arms: "arms arm", Core: "core abs stomach belly",
};
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
const words = (s: string) => s.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** Finds "chest machine" or "back pulley" as well as names. Best matches come first. */
export function searchExercises(list: Exercise[], text: string): Exercise[] {
  const wanted = plain(text);
  if (!wanted) return list;
  const score = (e: Exercise) => {
    const names = [e.name, ...e.other_names].map(plain);
    if (names[0] === wanted) return 0;
    if (names.includes(wanted)) return 1;
    if (names[0].startsWith(wanted)) return 2;
    if (names.some((n) => n.includes(wanted))) return 3;
    const about = infoOf(e.id);
    const all = words([e.name, ...e.other_names, e.body_part, ALSO[e.body_part] ?? "", about?.equipment ?? "", ALSO[about?.equipment ?? ""] ?? "", about?.muscle ?? ""].join(" "));
    return words(text).every((w) => all.some((x) => x === w || x === `${w}s` || (w.length > 3 && x.startsWith(w)))) ? 4 : 9;
  };
  return list.map((e) => [score(e), e] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0]).map(([, e]) => e);
}
