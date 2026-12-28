import { addDays, dayOf, weekStart, type Day } from "./time";
import { isCounted, totals, type Meal } from "./food";

export interface WeekNumbers {
  /** Average per day that has at least one counted meal. null when there is no such day. */
  protein: number | null;
  calories: number | null;
  loggedDays: number;
  workouts: number;
}

export interface Recap {
  from: Day;
  to: Day;
  thisWeek: WeekNumbers;
  lastWeek: WeekNumbers;
}

export function weekNumbers(start: Day, meals: Meal[], workouts: { finished_at: string }[], zone: string): WeekNumbers {
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const inWeek = (iso: string) => days.includes(dayOf(iso, zone));
  const counted = meals.filter((m) => isCounted(m) && inWeek(m.eaten_at));
  const loggedDays = new Set(counted.map((m) => dayOf(m.eaten_at, zone))).size;
  const sum = totals(counted.flatMap((m) => m.items));
  return {
    protein: loggedDays ? Math.round(sum.protein / loggedDays) : null,
    calories: loggedDays ? Math.round(sum.calories / loggedDays) : null,
    loggedDays,
    workouts: workouts.filter((w) => inWeek(w.finished_at)).length,
  };
}

export function recap(today: Day, meals: Meal[], workouts: { finished_at: string }[], zone: string): Recap {
  const from = weekStart(today);
  return {
    from, to: addDays(from, 6),
    thisWeek: weekNumbers(from, meals, workouts, zone),
    lastWeek: weekNumbers(addDays(from, -7), meals, workouts, zone),
  };
}

/** "4 g more than last week". null when there is nothing fair to compare. */
export function change(now: number | null, before: number | null, unit = ""): string | null {
  if (now === null || before === null) return null;
  const diff = now - before;
  const u = unit ? ` ${unit}` : "";
  if (diff === 0) return "same as last week";
  return `${Math.abs(diff)}${u} ${diff > 0 ? "more" : "less"} than last week`;
}
