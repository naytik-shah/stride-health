import { addDays, dayOf, weekStart, type Day } from "./time";
import { number, type SavedSet } from "./workout";

export const WEEK_GOAL = 3; // workouts in a week

export interface WeekStreak { thisWeek: number; weeks: number }

/** Weeks in a row with 3 workouts. The running week can only add to the streak, never break it. */
export function weekStreak(times: string[], today: Day, zone: string): WeekStreak {
  const count = new Map<Day, number>();
  for (const t of times) {
    const week = weekStart(dayOf(t, zone));
    count.set(week, (count.get(week) ?? 0) + 1);
  }
  const now = weekStart(today);
  const thisWeek = count.get(now) ?? 0;
  let weeks = thisWeek >= WEEK_GOAL ? 1 : 0;
  for (let w = addDays(now, -7); (count.get(w) ?? 0) >= WEEK_GOAL; w = addDays(w, -7)) weeks++;
  return { thisWeek, weeks };
}

/** The longest run of full weeks ever, so a badge never disappears. */
export function longestStreak(times: string[], zone: string): number {
  return Math.max(0, ...times.map((t) => weekStreak(times.filter((x) => x <= t), dayOf(t, zone), zone).weeks));
}

const inKg = (s: { weight: number | null; unit: string }) => (s.weight ?? 0) * (s.unit === "lb" ? 0.45359237 : 1);
type AnySet = SavedSet & { exercise_id: string };
const heaviest = (sets: AnySet[]) => {
  const best = new Map<string, AnySet>();
  for (const s of sets) if (!s.bodyweight && s.weight && (!best.has(s.exercise_id) || inKg(s) > inKg(best.get(s.exercise_id)!) + 0.01)) best.set(s.exercise_id, s);
  return best;
};

/** Exercises whose heaviest weight went up. The first time an exercise is done does not count. */
export function newBests(before: AnySet[], now: AnySet[]): { exercise_id: string; weight: string }[] {
  const old = heaviest(before);
  return [...heaviest(now)].filter(([id, s]) => old.has(id) && inKg(s) > inKg(old.get(id)!) + 0.01)
    .map(([exercise_id, s]) => ({ exercise_id, weight: `${number(s.weight!)} ${s.unit}` }));
}

/** A gentle idea for next time: a little more weight, only when every set went as well as the time before. */
export function nextWeight(last: SavedSet[], before: SavedSet[] | undefined): string | null {
  if (!before?.length || last.length < before.length) return null;
  const unit = last[0].unit;
  if ([...last, ...before].some((s) => s.bodyweight || !s.weight || s.unit !== unit)) return null;
  if (!before.every((b, i) => last[i].reps >= b.reps && last[i].weight! >= b.weight!)) return null;
  return `${number(Math.max(...last.map((s) => s.weight!)) + (unit === "kg" ? 2.5 : 5))} ${unit}`;
}

export interface Badge { name: string; how: string; earned: boolean }

export function badges(n: { workouts: number; longest: number; best: boolean; proteinDays: number }): Badge[] {
  return [
    { name: "First workout", how: "Save one workout", earned: n.workouts >= 1 },
    { name: "7 workouts", how: `Save 7 workouts, ${Math.min(n.workouts, 7)} of 7 so far`, earned: n.workouts >= 7 },
    { name: "25 workouts", how: `Save 25 workouts, ${Math.min(n.workouts, 25)} of 25 so far`, earned: n.workouts >= 25 },
    { name: "4-week streak", how: "Train 3 times a week, 4 weeks in a row", earned: n.longest >= 4 },
    { name: "First personal best", how: "Lift more than your last best in any exercise", earned: n.best },
    { name: "Protein goal, 7 days", how: `Reach your protein goal on 7 days, ${Math.min(n.proteinDays, 7)} of 7 so far`, earned: n.proteinDays >= 7 },
  ];
}
