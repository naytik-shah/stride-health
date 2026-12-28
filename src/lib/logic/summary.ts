// The words for WhatsApp and for "Listen to today". Plain templates: no AI is used here.
import { describeItem, isCounted, MEAL_KINDS, MEAL_LABEL, proteinLeft, totals, type Meal } from "./food";
import { shortDay, type Day } from "./time";
import { describeSets, type SavedSet } from "./workout";

export interface DayWorkout {
  id: string;
  title: string;
  started_at: string;
  finished_at: string;
  exercises: { name: string; sets: SavedSet[] }[];
}

export interface DayData {
  day: Day;
  meals: Meal[];
  workouts: DayWorkout[];
}

export interface SummaryPerson {
  name: string;
  proteinGoal: number | null;
}

export function whatsappMessage(person: SummaryPerson, data: DayData, link: string): string {
  const lines: string[] = [[person.name, shortDay(data.day)].filter(Boolean).join(", "), ""];
  if (data.meals.length) {
    const counted = data.meals.some(isCounted);
    const eaten = Math.round(totals(data.meals.flatMap((m) => m.items)).protein);
    if (counted) lines.push(`Food: about ${eaten} g protein${person.proteinGoal ? ` of ${person.proteinGoal} g` : ""}`);
    else lines.push("Food: not counted yet");
    for (const kind of MEAL_KINDS) {
      const meals = data.meals.filter((m) => m.kind === kind);
      if (!meals.length) continue;
      const items = meals.flatMap((m) => m.items.map(describeItem));
      const pending = meals.some((m) => !m.items.length);
      if (pending) items.push(items.length ? "plus a photo, not counted yet" : meals.some((m) => m.photo_path) ? "photo only, not counted yet" : "not counted yet");
      lines.push(`- ${MEAL_LABEL[kind]}: ${items.join(", ")}`);
    }
  } else lines.push("Food: nothing logged");
  lines.push("");
  if (data.workouts.length) {
    for (const w of data.workouts) {
      lines.push(`Workout: ${w.title}`);
      for (const e of w.exercises) lines.push(`- ${e.name}: ${describeSets(e.sets)}`);
    }
  } else lines.push("Workout: none logged");
  lines.push("", `Photos and details: ${link}`);
  return lines.join("\n");
}

export const whatsappUrl = (message: string) => `https://wa.me/?text=${encodeURIComponent(message)}`;

export const SPOKEN_LIMIT = 350;

/** Short text for the voice. Hindi words are in Devanagari because the voice reads that best. */
export function spokenSummary(person: SummaryPerson, data: DayData, language: "hi" | "en"): string {
  const hi = language === "hi";
  const eaten = Math.round(totals(data.meals.flatMap((m) => m.items)).protein);
  const left = proteinLeft(person.proteinGoal, eaten);
  const uncounted = data.meals.filter((m) => !isCounted(m)).length;
  const say: string[] = [];
  const name = person.name.split(/\s+/)[0]?.slice(0, 20) ?? "";
  if (name) say.push(`${name}${hi ? "," : ","}`);

  if (!data.meals.length) say.push(hi ? "आज अभी तक कोई meal log नहीं हुआ है।" : "no meals are logged for today yet.");
  else {
    if (eaten || uncounted < data.meals.length)
      say.push(hi ? `आज आपने लगभग ${eaten} ग्राम protein लिया है।` : `you have had about ${eaten} grams of protein today.`);
    if (left && left.left > 0) say.push(hi ? `Goal तक ${left.left} ग्राम बाकी है।` : `${left.left} grams left to reach your goal.`);
    else if (left) say.push(hi ? "आपका protein goal पूरा हो गया है।" : "You have reached your protein goal.");
    if (uncounted) say.push(hi ? `${uncounted} meal अभी गिना नहीं गया है।` : `${uncounted} ${uncounted === 1 ? "meal is" : "meals are"} not counted yet.`);
  }

  if (!data.workouts.length) say.push(hi ? "आज कोई workout log नहीं हुआ है।" : "No workout is logged for today.");
  else {
    const exercises = data.workouts.flatMap((w) => w.exercises);
    const sets = exercises.reduce((n, e) => n + e.sets.length, 0);
    // A session without its own name is called "Workout", which is not worth reading out.
    const title = data.workouts.map((w) => w.title).filter((t) => t !== "Workout").join(", ").slice(0, 60);
    say.push(hi ? `Workout में ${title ? `${title}, ` : ""}${exercises.length} exercise और ${sets} set पूरे हुए।`
      : `Your workout ${title ? `was ${title}, with` : "had"} ${exercises.length} ${exercises.length === 1 ? "exercise" : "exercises"} and ${sets} ${sets === 1 ? "set" : "sets"}.`);
    const top = exercises.flatMap((e) => e.sets.filter((s) => !s.bodyweight && s.weight).map((s) => ({ name: e.name, s })))
      .sort((x, y) => toKg(y.s) - toKg(x.s))[0];
    if (top) {
      const unit = top.s.unit === "kg" ? (hi ? "किलो" : "kilos") : hi ? "पाउंड" : "pounds";
      const line = hi ? `सबसे भारी set था ${top.name}, ${top.s.weight} ${unit}।` : `The heaviest set was ${top.name} at ${top.s.weight} ${unit}.`;
      if ([...say, line].join(" ").length <= SPOKEN_LIMIT) say.push(line);
    }
  }
  const text = say.join(" ");
  return text.length <= SPOKEN_LIMIT ? text : text.slice(0, SPOKEN_LIMIT - 1).replace(/\s+\S*$/, "");
}

const toKg = (s: SavedSet) => (s.weight ?? 0) * (s.unit === "lb" ? 0.4536 : 1);
