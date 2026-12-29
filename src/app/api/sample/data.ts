// Two weeks of made-up but believable data for the sample account.
import { addDays, momentAt, type Day } from "@/lib/logic/time";
import type { MealKind } from "@/lib/logic/food";
import { fromTable } from "@/lib/logic/food-table";

type Food = [name: string, amount: number, unit: string, grams: number, protein: number, calories: number];
const F: Record<string, Food> = {
  eggs: ["Boiled egg", 4, "piece", 200, 25, 310], bread: ["Brown bread", 2, "slice", 60, 6, 150], poha: ["Poha", 1, "bowl", 200, 5, 270],
  milk: ["Milk", 1, "glass", 250, 8, 150], oats: ["Oats", 1, "bowl", 250, 11, 290], banana: ["Banana", 1, "piece", 110, 1, 100],
  roti: ["Roti", 3, "piece", 120, 9, 330], dal: ["Dal", 1, "katori", 150, 8, 140], rice: ["Rice", 1, "katori", 150, 4, 195],
  paneer: ["Paneer", 100, "gram", 100, 19, 280], dahi: ["Dahi", 1, "katori", 150, 5, 95], rajma: ["Rajma", 1, "katori", 180, 10, 190],
  chicken: ["Chicken curry", 150, "gram", 150, 34, 290], sabzi: ["Mixed sabzi", 1, "katori", 150, 3, 120], soya: ["Soya chunks", 50, "gram", 50, 26, 170],
  whey: ["Whey", 1, "scoop", 30, 24, 120], chana: ["Roasted chana", 1, "katori", 40, 9, 150], chai: ["Chai", 1, "cup", 120, 2, 70],
};
const MENUS: Record<MealKind, { at: string; plates: (keyof typeof F)[][] }> = {
  breakfast: { at: "08:40", plates: [["eggs", "bread"], ["oats", "milk", "banana"], ["poha", "milk"], ["eggs", "bread", "chai"]] },
  lunch: { at: "13:30", plates: [["roti", "dal", "dahi"], ["rice", "rajma", "dahi"], ["roti", "paneer", "sabzi"]] },
  snack: { at: "17:15", plates: [["whey", "banana"], ["chana", "chai"]] },
  dinner: { at: "20:50", plates: [["roti", "chicken"], ["roti", "paneer", "dal"], ["rice", "soya", "sabzi"], ["roti", "dal", "sabzi"]] },
};
const ROUTINES = [
  { name: "Leg day", lifts: [["leg_press", 80, 15], ["leg_extension", 30, 15], ["leg_curl", 25, 12], ["calf_raise", 40, 20]] },
  { name: "Push day", lifts: [["bench_press", 45, 10], ["shoulder_press", 15, 12], ["pec_fly", 25, 12], ["triceps_pushdown", 20, 15]] },
  { name: "Pull day", lifts: [["lat_pulldown", 45, 12], ["seated_row", 40, 12], ["dumbbell_curl", 10, 12], ["pull_up", null, 6]] },
] as const;

export function sampleRows(today: Day, zone: string, now: Date) {
  const meals: Record<string, unknown>[] = [], meal_items: Record<string, unknown>[] = [];
  const workouts: Record<string, unknown>[] = [], workout_sets: Record<string, unknown>[] = [];
  const routines = ROUTINES.map((r) => ({ id: crypto.randomUUID(), name: r.name }));
  const routine_exercises = ROUTINES.flatMap((r, i) => r.lifts.map(([exercise_id], position) => ({ routine_id: routines[i].id, position, exercise_id })));

  const addMeal = (kind: MealKind, turn: number, at: Date) => {
    const id = crypto.randomUUID();
    meals.push({ id, eaten_at: at.toISOString(), kind, photo_path: null, note: "" });
    const plates = MENUS[kind].plates;
    plates[turn % plates.length].forEach((key, position) => {
      const [name, amount, unit, grams, protein_g, calories] = F[key];
      const item = fromTable({ name, amount, unit, grams, protein_g, carbs_g: null, fat_g: null, calories, source: "estimated", assumed: false, from_table: false });
      meal_items.push({ meal_id: id, position, ...item });
    });
  };

  for (let i = 13; i >= 0; i--) {
    const day = addDays(today, -i);
    const turn = 13 - i;
    for (const kind of ["breakfast", "lunch", "snack", "dinner"] as const) {
      const at = momentAt(day, MENUS[kind].at, zone);
      const skipped = i > 0 && (turn * 7 + kind.length) % 11 === 0; // nobody logs everything
      if (at <= now && !skipped) addMeal(kind, turn, at);
    }
    // A workout on most days, a little heavier in the second week.
    if (i > 0 && turn % 5 !== 2 && turn % 5 !== 4) {
      const index = Math.floor(turn / 2) % 3;
      const id = crypto.randomUUID();
      const finish = momentAt(day, "18:50", zone);
      workouts.push({ id, routine_id: routines[index].id, title: ROUTINES[index].name, started_at: new Date(finish.getTime() - 55 * 60_000).toISOString(), finished_at: finish.toISOString() });
      ROUTINES[index].lifts.forEach(([exercise_id, weight, reps], exercise_order) => {
        for (let set_order = 0; set_order < 3; set_order++)
          workout_sets.push({
            workout_id: id, exercise_id, exercise_order, set_order, reps: Math.max(4, reps - set_order), unit: "kg",
            weight: weight === null ? null : weight + (turn >= 7 ? 2.5 : 0), bodyweight: weight === null,
          });
      });
    }
  }
  if (!meals.some((m) => new Date(m.eaten_at as string) >= momentAt(today, "00:00", zone))) addMeal("breakfast", 0, now); // so Today is never empty
  return { routines, routine_exercises, meals, meal_items, workouts, workout_sets };
}
