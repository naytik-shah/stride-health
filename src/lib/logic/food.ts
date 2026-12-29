import { z } from "zod";

export const MEAL_KINDS = ["breakfast", "lunch", "snack", "dinner"] as const;
export type MealKind = (typeof MEAL_KINDS)[number];
export const MEAL_LABEL: Record<MealKind, string> = { breakfast: "Breakfast", lunch: "Lunch", snack: "Snack", dinner: "Dinner" };

/** A first guess from the time of day. The user can change it with one tap. */
export function mealKindAt(clock: string): MealKind {
  const hour = Number(clock.slice(0, 2));
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "snack";
  return "dinner";
}

export const foodItemSchema = z.object({
  name: z.string().trim().min(1).max(80),
  amount: z.number().positive().max(100000).nullable(),
  unit: z.string().trim().max(20),
  grams: z.number().min(0).max(100000).nullable(),
  protein_g: z.number().min(0).max(1000).nullable(),
  carbs_g: z.number().min(0).max(2000).nullish(), // null = not recorded, never zero
  fat_g: z.number().min(0).max(2000).nullish(),
  calories: z.number().min(0).max(20000).nullable(),
  from_table: z.boolean().optional(), // true = worked out from our food table, not guessed by the AI
  source: z.enum(["estimated", "corrected"]),
  assumed: z.boolean(),
});
export type FoodItem = z.infer<typeof foodItemSchema>;

export interface Meal {
  id: string;
  eaten_at: string;
  kind: MealKind;
  photo_path: string | null;
  note: string;
  items: FoodItem[];
}

export interface MemoryRow {
  food_key: string;
  unit: string;
  name: string;
  grams: number | null;
  protein_g: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  calories: number | null;
}

export const saveMealSchema = z.object({
  id: z.uuid(),
  eaten_at: z.iso.datetime(),
  kind: z.enum(MEAL_KINDS),
  photo_path: z.string().max(200).nullable(),
  note: z.string().max(1000),
  items: z.array(foodItemSchema).max(50),
});
export type SaveMeal = z.infer<typeof saveMealSchema>;

const round = (n: number, places = 0) => Math.round(n * 10 ** places) / 10 ** places;

/** Foods are remembered by a simple form of their name: "Dal " and "dal" are the same food. */
export function foodKey(name: string): string {
  return name.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().slice(0, 80);
}

const UNIT_ALIASES: Record<string, string> = {
  g: "gram", gm: "gram", gms: "gram", grams: "gram", katoris: "katori", bowls: "bowl", scoops: "scoop", rotis: "roti",
  pieces: "piece", pcs: "piece", pc: "piece", glasses: "glass", cups: "cup", slices: "slice", plates: "plate",
  tablespoons: "tablespoon", tbsp: "tablespoon", teaspoons: "teaspoon", tsp: "teaspoon", millilitre: "ml", millilitres: "ml",
};
export function cleanUnit(unit: string): string {
  const u = unit.toLowerCase().trim();
  return UNIT_ALIASES[u] ?? u;
}

/** A meal counts only when at least one item has a protein value. Photo-only meals do not. */
export function isCounted(meal: { items: FoodItem[] }): boolean {
  return meal.items.some((i) => i.protein_g !== null);
}

export interface Totals { protein: number; calories: number; carbs: number | null; fat: number | null; partly: boolean }

/** carbs and fat are null when no food has them. partly = some foods have them and some do not (old meals). */
export function totals(items: FoodItem[]): Totals {
  const known = items.filter((i) => i.carbs_g != null && i.fat_g != null);
  const sum = (pick: (i: FoodItem) => number) => (known.length ? round(known.reduce((all, i) => all + pick(i), 0), 1) : null);
  return {
    carbs: sum((i) => i.carbs_g!), fat: sum((i) => i.fat_g!), partly: known.length > 0 && known.length < items.length,
    protein: round(items.reduce((sum, i) => sum + (i.protein_g ?? 0), 0), 1),
    calories: round(items.reduce((sum, i) => sum + (i.calories ?? 0), 0)),
  };
}

export function proteinLeft(goal: number | null, eaten: number): { left: number; over: number } | null {
  if (!goal) return null;
  const e = Math.round(eaten);
  return { left: Math.max(0, goal - e), over: Math.max(0, e - goal) };
}

/** Changing the amount scales the numbers, so "2 katori" to "3 katori" just works. */
export function withAmount(item: FoodItem, amount: number | null): FoodItem {
  if (!amount || !item.amount) return { ...item, amount, assumed: false };
  const k = amount / item.amount;
  const scale = (n: number | null, p: number) => (n === null ? null : round(n * k, p));
  return { ...item, amount, assumed: false, grams: scale(item.grams, 0), protein_g: scale(item.protein_g, 1), carbs_g: scale(item.carbs_g ?? null, 1), fat_g: scale(item.fat_g ?? null, 1), calories: scale(item.calories, 0) };
}

/** Uses the user's own corrected numbers in place of the AI's, when we have them for this food and unit. */
export function applyMemory(items: FoodItem[], memory: MemoryRow[]): FoodItem[] {
  return items.map((item) => {
    const row = memory.find((m) => m.food_key === foodKey(item.name) && m.unit === cleanUnit(item.unit));
    if (!row || !item.amount) return item;
    const times = (n: number | null, p: number, fallback: number | null) => (n === null ? fallback : round(n * item.amount!, p));
    return {
      ...item, source: "corrected", from_table: false,
      carbs_g: times(row.carbs_g ?? null, 1, item.carbs_g ?? null), fat_g: times(row.fat_g ?? null, 1, item.fat_g ?? null),
      grams: times(row.grams, 0, item.grams), protein_g: times(row.protein_g, 1, item.protein_g), calories: times(row.calories, 0, item.calories),
    };
  });
}

/** Values to remember for ONE unit of each corrected food. */
export function toMemory(items: FoodItem[]): MemoryRow[] {
  return items.filter((i) => i.source === "corrected" && i.amount && foodKey(i.name) && (i.protein_g !== null || i.calories !== null)).map((i) => {
    const per = (n: number | null) => (n === null ? null : n / i.amount!);
    return { food_key: foodKey(i.name), unit: cleanUnit(i.unit), name: i.name, grams: per(i.grams), protein_g: per(i.protein_g), carbs_g: per(i.carbs_g ?? null), fat_g: per(i.fat_g ?? null), calories: per(i.calories) };
  });
}

const WORD_NUMBERS: Record<string, number> = {
  ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, aadha: 0.5, half: 0.5,
};

/**
 * If every food in the text is one the user has already corrected, build the meal without asking the AI.
 * Returns null whenever anything is not a perfect match.
 */
export function mealFromMemory(text: string, memory: MemoryRow[]): FoodItem[] | null {
  const chunks = text.toLowerCase().split(/\s*(?:,|\+|&|\baur\b|\band\b|\n|।)\s*/).map((c) => c.trim()).filter(Boolean);
  if (!chunks.length || !memory.length) return null;
  const items: FoodItem[] = [];
  for (const chunk of chunks) {
    const words = chunk.split(/\s+/);
    const amount = WORD_NUMBERS[words[0]] ?? (/^\d+(\.\d+)?$/.test(words[0]) ? Number(words[0]) : null);
    if (!amount) return null;
    const rest = words.slice(1);
    const row = memory.find((m) => {
      if (m.protein_g === null || m.calories === null) return false; // half-known foods still need the AI
      const said = foodKey(rest.join(" "));
      if (m.unit && rest.length > 1 && cleanUnit(rest[0]) === m.unit) return foodKey(rest.slice(1).join(" ")) === m.food_key;
      return !m.unit && said === m.food_key;
    });
    if (!row) return null;
    items.push(...applyMemory([{ name: row.name, amount, unit: row.unit, grams: null, protein_g: null, calories: null, source: "corrected", assumed: false }], [row]));
  }
  return items;
}

const MANY: Record<string, string> = { slice: "slices", scoop: "scoops", glass: "glasses", cup: "cups", plate: "plates", bowl: "bowls" };

/** "2 katori dal", "100 g paneer", "4 eggs", or just "dal" when the amount was only assumed. */
export function describeItem(item: FoodItem): string {
  const name = item.name.charAt(0).toLowerCase() + item.name.slice(1);
  if (item.assumed || !item.amount) return name;
  const unit = cleanUnit(item.unit);
  const many = item.amount > 1;
  const amount = String(round(item.amount, 2));
  if (unit === "gram") return `${amount} g ${name}`;
  if (!unit || unit === "piece" || foodKey(name).includes(unit)) return `${amount} ${many ? name.replace(/\b(egg|banana|apple)$/, "$1s") : name}`;
  return `${amount} ${many ? (MANY[unit] ?? unit) : unit} ${name}`;
}

/** "Paneer, 100 g" or "Dal, 2 katori". The weight sits with the food, away from the protein. */
export function foodTitle(item: FoodItem): string {
  if (item.assumed || !item.amount) return item.name;
  const unit = cleanUnit(item.unit);
  const amount = String(round(item.amount, 2));
  if (unit === "gram") return `${item.name}, ${amount} g`;
  if (!unit || foodKey(item.name).includes(unit)) return `${item.name}, ${amount}`;
  return `${item.name}, ${amount} ${item.amount > 1 ? (MANY[unit] ?? (unit === "piece" ? "pieces" : unit)) : unit}`;
}

/** "19 g protein, 2 g carbs, 25 g fat, 305 calories". Missing numbers say "not recorded". */
export function numbersLine(n: { protein: number | null; carbs: number | null; fat: number | null; calories: number | null; partly?: boolean }): string {
  const part = (value: number | null, word: string) => (value === null ? null : `${Math.round(value)} g ${word}`);
  const parts = [part(n.protein, "protein"), part(n.carbs, "carbs"), part(n.fat, "fat"), n.calories === null ? null : `${Math.round(n.calories).toLocaleString("en-IN")} calories`].filter(Boolean).join(", ");
  const missing = [n.protein === null && "protein", n.carbs === null && "carbs", n.fat === null && "fat", n.calories === null && "calories"].filter(Boolean) as string[];
  const words = missing.length ? `${missing.length > 1 ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}` : missing[0]} not recorded` : n.partly ? "carbs and fat not recorded for some foods" : "";
  return [parts, words && words.charAt(0).toUpperCase() + words.slice(1)].filter(Boolean).join(". ");
}
export const itemNumbers = (i: FoodItem) => numbersLine({ protein: i.protein_g, carbs: i.carbs_g ?? null, fat: i.fat_g ?? null, calories: i.calories });

/** "19 g protein, 305 calories". Carbs and fat are still saved, but the screens do not show them for now. */
export function shortNumbers(protein: number | null, calories: number | null): string {
  return [protein === null ? "Protein not recorded" : `${Math.round(protein)} g protein`, calories === null ? "calories not recorded" : `${Math.round(calories).toLocaleString("en-IN")} calories`].join(", ");
}
