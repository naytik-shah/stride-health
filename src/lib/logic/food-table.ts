// Nutrition per 100 g, as eaten. Every row says where its numbers come from. Nothing here is from memory:
// the USDA rows were copied by a script from FoodData Central (FNDDS 2021-2023 and SR Legacy 2018).
// "units" is the usual weight in grams of one katori, roti, piece and so on. These are normal home sizes, not exact.
// Left out because no value for the cooked food could be confirmed: poha, curd rice, soya chunks.
import { cleanUnit, foodKey, type FoodItem } from "./food";

export interface FoodRow {
  name: string; other: string[]; protein: number; carbs: number; fat: number; calories: number; units: Record<string, number>; source: string;
}

export const FOODS: FoodRow[] = [
  { name: "Paneer", other: ["cottage cheese", "raw paneer"], protein: 18.9, carbs: 2.4, fat: 24.8, calories: 305, units: { katori: 100, cup: 150 }, source: "Given in the project brief" },
  { name: "Roti", other: ["chapati", "chapatti", "phulka", "tawa roti", "wheat roti"], protein: 7.8, carbs: 46.1, fat: 9.2, calories: 299, units: {"roti": 40, "piece": 40, "": 40}, source: "USDA FNDDS 2707713: Bread, chappatti or roti" },
  { name: "Rice", other: ["chawal", "white rice", "steamed rice", "plain rice", "boiled rice", "cooked rice", "jeera rice"], protein: 2.7, carbs: 28.0, fat: 0.3, calories: 129, units: {"katori": 150, "cup": 158, "bowl": 200, "plate": 250}, source: "USDA FNDDS 2708408: Rice, white, cooked, no added fat" },
  { name: "Dal", other: ["daal", "dal tadka", "lentil curry", "moong dal", "toor dal", "masoor dal", "dal fry", "arhar dal"], protein: 3.7, carbs: 12.3, fat: 5.7, calories: 111, units: {"katori": 150, "cup": 240, "bowl": 200}, source: "USDA FNDDS 2707431: Lentil curry" },
  { name: "Sambar", other: ["sambhar"], protein: 4.3, carbs: 11.8, fat: 2.7, calories: 86, units: {"katori": 150, "cup": 248, "bowl": 200}, source: "USDA FNDDS 2707430: Sambar, vegetable stew" },
  { name: "Rajma", other: ["kidney beans", "boiled rajma"], protein: 8.7, carbs: 22.8, fat: 0.5, calories: 127, units: {"katori": 150, "cup": 177, "bowl": 200}, source: "USDA SR Legacy 173740: Beans, kidney, all types, mature seeds, cooked, boiled, without salt" },
  { name: "Chole", other: ["chickpeas", "chana", "kabuli chana", "chhole", "boiled chana"], protein: 8.2, carbs: 25.5, fat: 8.9, calories: 211, units: {"katori": 150, "cup": 185, "bowl": 200}, source: "USDA FNDDS 2707415: Chickpeas, from dried, fat added" },
  { name: "Palak paneer", other: [], protein: 5.4, carbs: 4.3, fat: 7.0, calories: 101, units: {"katori": 150, "cup": 200, "bowl": 200}, source: "USDA FNDDS 2709631: Palak Paneer" },
  { name: "Dahi", other: ["curd", "yogurt", "yoghurt", "plain curd"], protein: 3.5, carbs: 4.7, fat: 3.2, calories: 61, units: {"katori": 150, "cup": 245, "bowl": 200}, source: "USDA SR Legacy 171284: Yogurt, plain, whole milk" },
  { name: "Milk", other: ["doodh", "whole milk", "full cream milk"], protein: 3.3, carbs: 4.6, fat: 3.2, calories: 61, units: {"glass": 250, "cup": 244, "ml": 1.03, "katori": 150}, source: "USDA FNDDS 2705385: Milk, whole" },
  { name: "Upma", other: [], protein: 2.0, carbs: 13.8, fat: 2.6, calories: 87, units: {"katori": 150, "cup": 170, "bowl": 200, "plate": 200}, source: "USDA FNDDS 2709128: Upma" },
  { name: "Idli", other: ["idly"], protein: 6.4, carbs: 25.0, fat: 0.3, calories: 128, units: {"piece": 38, "idli": 38, "": 38}, source: "USDA FNDDS 2708346: Idli" },
  { name: "Dosa", other: ["plain dosa", "sada dosa"], protein: 5.7, carbs: 37.0, fat: 4.0, calories: 210, units: {"piece": 90, "dosa": 90, "": 90}, source: "USDA FNDDS 2708347: Dosa, plain" },
  { name: "Paratha", other: ["plain paratha"], protein: 6.4, carbs: 45.4, fat: 13.2, calories: 326, units: {"piece": 70, "paratha": 70, "": 70}, source: "USDA FNDDS 2707715: Bread, paratha" },
  { name: "Puri", other: ["poori"], protein: 6.8, carbs: 39.2, fat: 24.9, calories: 409, units: {"piece": 36, "puri": 36, "": 36}, source: "USDA FNDDS 2707714: Bread, puri" },
  { name: "Sabzi", other: ["sabji", "mixed vegetable", "mixed sabzi", "mix veg", "vegetable curry", "subzi"], protein: 1.6, carbs: 8.8, fat: 5.3, calories: 86, units: {"katori": 150, "cup": 240, "bowl": 200}, source: "USDA FNDDS 2710067: Vegetable curry" },
  { name: "Boiled egg", other: ["egg", "eggs", "anda", "ande", "boiled eggs", "whole egg"], protein: 12.4, carbs: 1.0, fat: 10.0, calories: 143, units: {"piece": 50, "egg": 50, "": 50}, source: "USDA FNDDS 2707154: Egg, whole, boiled or poached" },
  { name: "Egg white", other: ["egg whites", "boiled egg white"], protein: 10.7, carbs: 2.4, fat: 0.0, calories: 52, units: {"piece": 33, "": 33}, source: "USDA FNDDS 2707170: Egg, white, cooked, no added fat" },
  { name: "Omelette", other: ["omelet", "fried egg", "egg bhurji"], protein: 11.6, carbs: 0.9, fat: 15.8, calories: 192, units: {"piece": 55, "egg": 55, "": 55}, source: "USDA FNDDS 2707200: Egg omelet or scrambled egg, made with oil" },
  { name: "Chicken breast", other: ["grilled chicken", "grilled chicken breast", "boiled chicken"], protein: 30.2, carbs: 0.0, fat: 3.5, calories: 161, units: {"piece": 120, "breast": 120}, source: "USDA FNDDS 2705956: Chicken breast, baked, broiled, or roasted, skin not eaten, from raw" },
  { name: "Chicken curry", other: ["chicken gravy"], protein: 6.5, carbs: 6.5, fat: 6.5, calories: 107, units: {"katori": 150, "cup": 240, "bowl": 200}, source: "USDA FNDDS 2706437: Chicken curry" },
  { name: "Chicken biryani", other: ["biryani chicken"], protein: 7.2, carbs: 13.6, fat: 2.4, calories: 104, units: {"katori": 150, "cup": 196, "plate": 300, "bowl": 200}, source: "USDA FNDDS 2706538: Biryani with chicken" },
  { name: "Fish", other: ["tilapia", "grilled fish"], protein: 26.2, carbs: 0.0, fat: 2.6, calories: 128, units: {}, source: "USDA SR Legacy 175177: Fish, tilapia, cooked, dry heat" },
  { name: "Fish curry", other: ["machli curry"], protein: 4.9, carbs: 6.7, fat: 5.4, calories: 93, units: {"katori": 150, "cup": 240, "bowl": 200}, source: "USDA FNDDS 2706460: Fish curry" },
  { name: "Tofu", other: ["firm tofu"], protein: 17.3, carbs: 2.8, fat: 8.7, calories: 144, units: {"katori": 150, "cup": 252}, source: "USDA SR Legacy 172475: Tofu, raw, firm, prepared with calcium sulfate" },
  { name: "Sprouts", other: ["moong sprouts", "ankurit moong", "mung sprouts"], protein: 3.0, carbs: 5.9, fat: 0.2, calories: 30, units: {"katori": 80, "cup": 90, "bowl": 100}, source: "USDA SR Legacy 169957: Mung beans, mature seeds, sprouted, raw" },
  { name: "Oats", other: ["raw oats", "oats dry", "rolled oats"], protein: 13.2, carbs: 67.7, fat: 6.5, calories: 379, units: {"cup": 80, "scoop": 30, "katori": 40, "bowl": 50, "plate": 50}, source: "USDA FNDDS 2708489: Oats, raw" },
  { name: "Oatmeal", other: ["oats porridge", "cooked oats"], protein: 2.2, carbs: 11.4, fat: 1.1, calories: 64, units: {"cup": 240, "bowl": 240, "katori": 150}, source: "USDA FNDDS 2708381: Oatmeal, regular or quick, made with water, no added fat" },
  { name: "Brown bread", other: ["whole wheat bread", "wheat bread", "atta bread"], protein: 12.3, carbs: 43.1, fat: 3.5, calories: 254, units: {"slice": 36, "piece": 36}, source: "USDA FNDDS 2707709: Bread, whole wheat" },
  { name: "Peanut butter", other: [], protein: 22.2, carbs: 22.3, fat: 51.4, calories: 598, units: {"tablespoon": 16, "teaspoon": 5}, source: "USDA FNDDS 2707537: Peanut butter" },
  { name: "Banana", other: ["kela"], protein: 1.1, carbs: 22.8, fat: 0.3, calories: 89, units: {"piece": 118, "banana": 118, "": 118}, source: "USDA SR Legacy 173944: Bananas, raw" },
  { name: "Apple", other: ["seb"], protein: 0.3, carbs: 13.8, fat: 0.2, calories: 52, units: {"piece": 182, "apple": 182, "": 182}, source: "USDA SR Legacy 171688: Apples, raw, with skin (Includes foods for USDA's Food Distribution Program)" },
  { name: "Almonds", other: ["badam", "almond"], protein: 21.4, carbs: 20.0, fat: 51.1, calories: 626, units: {"piece": 1.2, "": 1.2}, source: "USDA FNDDS 2707486: Almonds, unroasted" },
  { name: "Peanuts", other: ["mungfali", "moongphali", "roasted peanuts", "peanut"], protein: 28.0, carbs: 15.3, fat: 52.5, calories: 599, units: {"piece": 1}, source: "USDA FNDDS 2707516: Peanuts, roasted, unsalted" },
  { name: "Whey", other: ["whey protein", "protein powder", "protein shake", "whey powder"], protein: 78.1, carbs: 6.2, fat: 1.6, calories: 352, units: {"scoop": 26}, source: "USDA FNDDS 2710742: Nutritional powder mix, whey based, NFS" },
];

const byName = new Map(FOODS.flatMap((f) => [f.name, ...f.other].map((n) => [foodKey(n), f] as const)));
export const findFood = (name: string): FoodRow | null => byName.get(foodKey(name)) ?? byName.get(foodKey(name).replace(/s$/, "")) ?? null;

/** The weight eaten, in grams. Uses our usual sizes first, then the AI's guess of the weight. */
function gramsOf(item: FoodItem, food: FoodRow): number | null {
  if (!item.amount) return item.grams;
  const unit = cleanUnit(item.unit);
  if (unit === "gram") return item.amount;
  if (unit === "kg" || unit === "kilo") return item.amount * 1000;
  const one = food.units[unit] ?? (foodKey(unit) === foodKey(food.name) ? food.units.piece : undefined);
  return one ? item.amount * one : item.grams;
}

/** The app works out the numbers from the table. The user's own numbers are never touched. */
export function fromTable(item: FoodItem): FoodItem {
  const food = findFood(item.name);
  if (item.source === "corrected" && item.protein_g !== null) return item;
  const grams = food && gramsOf(item, food);
  if (!food || !grams) return item.from_table ? { ...item, from_table: false, grams: null, protein_g: null, carbs_g: null, fat_g: null, calories: null } : item;
  const of = (per100: number, places: number) => Math.round((per100 * grams * 10 ** places) / 100) / 10 ** places;
  return {
    ...item, source: "estimated", from_table: true, grams: Math.round(grams),
    protein_g: of(food.protein, 1), carbs_g: of(food.carbs, 1), fat_g: of(food.fat, 1), calories: of(food.calories, 0),
  };
}

/** The user's own protein and calories stay. Only missing carbs and fat are filled in. */
export function fillMissing(item: FoodItem): FoodItem {
  if (item.carbs_g != null && item.fat_g != null) return item;
  const table = fromTable({ ...item, source: "estimated" });
  return table.from_table ? { ...item, carbs_g: item.carbs_g ?? table.carbs_g, fat_g: item.fat_g ?? table.fat_g } : item;
}
