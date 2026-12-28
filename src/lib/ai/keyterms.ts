// Words that help the speech model hear gym and food talk correctly (at most 50).
const GYM_WORDS = ["reps", "sets", "set", "kilo", "kg", "drop set", "warm up", "bodyweight", "pounds", "dumbbell", "barbell"];
const FOOD_WORDS = [
  "roti", "chapati", "dal", "chawal", "rice", "paneer", "dahi", "sabzi", "katori", "whey", "scoop", "ande", "egg", "brown bread",
  "chicken", "rajma", "chole", "paratha", "poha", "upma", "idli", "dosa", "sambar", "oats", "doodh", "banana", "kela", "badam",
  "peanut butter", "soya chunks", "sprouts", "chana", "ghee", "khichdi", "biryani", "fish", "curd", "gram", "glass", "bowl",
  "plate", "slice", "chai", "lassi", "buttermilk", "tofu", "salad",
];

export const mealKeyterms = () => FOOD_WORDS.slice(0, 50);

export function workoutKeyterms(first: string[], common: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const add = (word: string) => {
    const key = word.toLowerCase();
    if (word && word.length <= 64 && !seen.has(key) && out.length < 50) { seen.add(key); out.push(word); }
  };
  first.slice(0, 50 - GYM_WORDS.length).forEach(add);
  GYM_WORDS.forEach(add);
  common.forEach(add);
  return out;
}
