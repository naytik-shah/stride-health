import { describe, expect, it } from "vitest";
import { checkMeal, checkWorkout } from "@/lib/ai/schemas";
import { workoutKeyterms } from "@/lib/ai/keyterms";
import { addHeard, changeTo, differsFromRoutine, goTo, newDraft, removeExercise, setsOf } from "@/lib/logic/draft";
import { applyMemory, describeItem, isCounted, mealFromMemory, mealKindAt, proteinLeft, toMemory, totals, withAmount, type FoodItem, type Meal } from "@/lib/logic/food";
import { linkIsOpen } from "@/lib/logic/share";
import { SPOKEN_LIMIT, spokenSummary, whatsappMessage, whatsappUrl, type DayData } from "@/lib/logic/summary";
import { sortSupplements } from "@/lib/logic/supplements";
import { addDays, clockOf, dayOf, dayRange, isDay, safeTimeZone, shortDay, weekStart } from "@/lib/logic/time";
import { change, recap } from "@/lib/logic/week";
import { describeSets, prefillSet, toSave, whatIsMissing, type SavedSet } from "@/lib/logic/workout";

const IST = "Asia/Kolkata";
const set = (reps: number, weight: number | null, unit: "kg" | "lb" = "kg"): SavedSet => ({ reps, weight, unit, bodyweight: weight === null });
const food = (o: Partial<FoodItem> = {}): FoodItem => ({ name: "Dal", amount: 2, unit: "katori", grams: 300, protein_g: 14, calories: 220, source: "estimated", assumed: false, ...o });
const meal = (eaten_at: string, items: FoodItem[], o: Partial<Meal> = {}): Meal => ({ id: eaten_at, eaten_at, kind: "lunch", photo_path: null, note: "", items, ...o });

describe("days in Asia/Kolkata", () => {
  it("starts a new day at midnight in India, not at midnight UTC", () => {
    expect(dayOf("2026-12-28T18:29:59Z", IST)).toBe("2026-12-28");
    expect(dayOf("2026-12-28T18:30:00Z", IST)).toBe("2026-12-29");
    expect(dayOf("2026-12-29T18:29:59.999Z", IST)).toBe("2026-12-29");
    expect(dayRange("2026-12-29", IST)).toEqual({ from: "2026-12-28T18:30:00.000Z", to: "2026-12-29T18:30:00.000Z" });
    expect(clockOf("2026-12-29T18:30:00Z", IST)).toBe("00:00");
  });
  it("handles year ends, leap days and clock changes", () => {
    expect(dayOf("2026-12-31T18:30:00Z", IST)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    const { from, to } = dayRange("2026-03-08", "America/New_York"); // a 23-hour day
    expect((Date.parse(to) - Date.parse(from)) / 3_600_000).toBe(23);
  });
  it("starts weeks on Monday", () => {
    expect(weekStart("2026-12-29")).toBe("2026-12-28");
    expect(weekStart("2026-12-28")).toBe("2026-12-28");
    expect(weekStart("2027-01-03")).toBe("2026-12-28");
  });
  it("refuses days that do not exist and unknown time zones", () => {
    expect(["2026-02-30", "2026-13-01", "29-12-2026", "", null, "2026-12-29'"].some(isDay)).toBe(false);
    expect(isDay("2026-12-29")).toBe(true);
    expect(safeTimeZone("Mars/Base")).toBe(IST);
    expect(shortDay("2026-12-29")).toBe("Tue 29 Dec");
  });
});

describe("checking AI replies", () => {
  const known = [{ id: "leg_press", name: "Leg press", bodyweight: false }, { id: "push_up", name: "Push-up", bodyweight: true }];
  const reply = (o: object) => JSON.stringify({ exercises: [], corrects_previous: false, unclear: [], ...o });
  const one = (o: object) => reply({ exercises: [{ name: "Leg press", matched_exercise_id: "leg_press", bodyweight: false, sets: [{ reps: 15, weight: 40, unit: "kg" }], ...o }] });

  it("accepts a good reply, also inside a code block", () => {
    expect(checkWorkout("```json\n" + one({}) + "\n```", known).exercises[0]).toEqual({ exerciseId: "leg_press", name: "Leg press", sets: [{ reps: 15, weight: 40, unit: "kg", bodyweight: false }] });
  });
  it("refuses anything that does not fit exactly", () => {
    for (const bad of [
      "not json", "{}", "null", one({ sets: [] }), one({ sets: [{ reps: "15", weight: 40, unit: "kg" }] }), one({ sets: [{ reps: -3, weight: 40, unit: "kg" }] }),
      one({ sets: [{ reps: 15, weight: 40, unit: "stone" }] }), one({ sets: [{ reps: 15, weight: 99999, unit: "kg" }] }), one({ extra: "field" }), reply({ hacked: true }),
    ]) expect(() => checkWorkout(bad, known), bad).toThrow();
  });
  it("keeps missing numbers empty and ignores made-up exercise ids", () => {
    const heard = checkWorkout(one({ name: "Zercher", matched_exercise_id: "made_up", sets: [{ reps: null, weight: 40, unit: "kg" }] }), known);
    expect(heard.exercises[0]).toEqual({ exerciseId: null, name: "Zercher", sets: [{ reps: null, weight: 40, unit: "kg", bodyweight: false }] });
    expect(whatIsMissing(heard.exercises[0].sets[0])).toBe("reps");
  });
  it("marks bodyweight sets, but not when a weight was added", () => {
    const sets = [{ reps: 20, weight: null, unit: "kg" }, { reps: 10, weight: 10, unit: "kg" }];
    const out = checkWorkout(one({ name: "Push-up", matched_exercise_id: "push_up", bodyweight: true, sets }), known).exercises[0].sets;
    expect(out.map((s) => s.bodyweight)).toEqual([true, false]);
    expect(out.map(whatIsMissing)).toEqual([null, null]);
  });
  it("checks meals the same way", () => {
    const item = { name: "Dal", amount: 2, unit: "Katoris", grams_est: 300, protein_g: 14, calories: 220, assumed: false };
    expect(checkMeal(JSON.stringify({ items: [item] }))[0]).toMatchObject(food());
    expect(checkMeal('{"items":[]}')).toEqual([]);
    for (const bad of [{ ...item, protein_g: -1 }, { ...item, amount: 0 }, { ...item, calories: "220" }, { ...item, advice: "eat less" }])
      expect(() => checkMeal(JSON.stringify({ items: [bad] }))).toThrow();
  });
  it("sends at most 50 hint words, today's exercises first, without repeats", () => {
    const words = workoutKeyterms(["Leg press", "leg press", ""], Array.from({ length: 90 }, (_, i) => `Exercise ${i}`));
    expect(words).toHaveLength(50);
    expect(words[0]).toBe("Leg press");
    expect(new Set(words.map((w) => w.toLowerCase())).size).toBe(50);
  });
});

describe("prefilled weights", () => {
  const last = [set(15, 40), set(12, 45)];
  const plain = { bodyweight: false };
  it("uses last time's set in the same position", () => {
    expect(prefillSet(last, [], plain)).toEqual(set(15, 40));
    expect(prefillSet(last, [set(15, 42.5)], plain)).toEqual(set(12, 45));
  });
  it("then repeats the set just done", () => {
    expect(prefillSet(last, [set(1, 1), set(2, 2)], plain)).toEqual(set(2, 2));
    expect(prefillSet(undefined, [set(8, 60, "lb")], plain)).toEqual(set(8, 60, "lb"));
  });
  it("never invents numbers for a new exercise", () => {
    expect(prefillSet(undefined, [], plain)).toEqual({ reps: null, weight: null, unit: "kg", bodyweight: false });
    expect(prefillSet(undefined, [], { bodyweight: true }).bodyweight).toBe(true);
  });
});

describe("the workout being done", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const start = newDraft(id, new Date("2026-12-29T12:00:00Z"), { id, name: "Leg day", exerciseIds: ["leg_press", "leg_curl"] });
  const heard = (exerciseId: string, sets: SavedSet[], correctsPrevious = false) => ({ exercises: [{ exerciseId, name: "x", sets }], correctsPrevious, unclear: [] });
  it("adds heard sets, and a correction replaces them", () => {
    const a = addHeard(addHeard(start, heard("leg_press", [set(15, 40)])), heard("leg_press", [set(12, 40)]));
    expect(a.exercises[0].sets).toHaveLength(2);
    expect(addHeard(a, heard("leg_press", [set(15, 45), set(12, 45)], true)).exercises[0].sets.map((s) => s.weight)).toEqual([45, 45]);
    expect(addHeard(a, heard("push_up", [set(20, null)])).current).toBe(2);
  });
  it("saves only exercises that have sets, in order", () => {
    const d = setsOf(start, 1, [set(10, 20), set(8, 25)]);
    const out = toSave(d, new Date("2026-12-29T13:00:00Z"));
    expect(out.sets.map((s) => [s.exercise_id, s.exercise_order, s.set_order])).toEqual([["leg_curl", 0, 0], ["leg_curl", 0, 1]]);
    expect(toSave(d, new Date("2026-12-29T11:00:00Z")).started_at).toBe("2026-12-29T11:00:00.000Z"); // phone clock moved back
  });
  it("notices when today is different from the routine", () => {
    const both = setsOf(setsOf(start, 0, [set(1, 1)]), 1, [set(1, 1)]);
    expect(differsFromRoutine(both, ["leg_press", "leg_curl"])).toBe(false);
    expect(differsFromRoutine(both, ["leg_press"])).toBe(true);
    expect(differsFromRoutine(start, ["leg_press"])).toBe(false);
  });
  it("keeps a sensible place when exercises are removed or changed", () => {
    expect(removeExercise({ ...start, current: 1 }, 1).current).toBe(0);
    const free = goTo(newDraft(id, new Date()), "leg_press");
    expect(changeTo(free, "leg_curl").exercises.map((e) => e.exerciseId)).toEqual(["leg_curl"]);
    expect(changeTo(start, "push_up").exercises).toHaveLength(3);
  });
});

describe("protein and food", () => {
  it("works out protein left", () => {
    expect(proteinLeft(120, 72.4)).toEqual({ left: 48, over: 0 });
    expect(proteinLeft(120, 130)).toEqual({ left: 0, over: 10 });
    expect(proteinLeft(null, 50)).toBeNull();
    expect(totals([food(), food({ protein_g: null, calories: 100 })])).toMatchObject({ protein: 14, calories: 320, carbs: null, fat: null });
  });
  it("does not count photo-only meals as zero", () => {
    expect(isCounted({ items: [] })).toBe(false);
    expect(isCounted({ items: [food({ protein_g: null })] })).toBe(false);
    expect(isCounted({ items: [food({ protein_g: 0 })] })).toBe(true);
  });
  it("scales numbers with the amount", () => {
    expect(withAmount(food(), 3)).toMatchObject({ amount: 3, grams: 450, protein_g: 21, calories: 330 });
    expect(withAmount(food(), null)).toMatchObject({ amount: null, protein_g: 14 });
  });
  it("remembers corrections for one unit and uses them for other amounts", () => {
    const memory = toMemory([food({ protein_g: 18, source: "corrected" }), food({ name: "Roti" })]);
    expect(memory).toHaveLength(1);
    expect(memory[0]).toMatchObject({ food_key: "dal", unit: "katori", protein_g: 9 });
    expect(applyMemory([food({ name: "dal ", amount: 1 })], memory)[0]).toMatchObject({ protein_g: 9, source: "corrected" });
    expect(applyMemory([food({ unit: "gram" })], memory)[0].protein_g).toBe(14);
  });
  it("skips the AI only when every food is known", () => {
    const memory = toMemory([food({ source: "corrected" }), food({ name: "Boiled egg", amount: 1, unit: "", protein_g: 6, calories: 78, source: "corrected" })]);
    expect(mealFromMemory("ek katori dal aur 4 boiled egg", memory)?.map((i) => i.protein_g)).toEqual([7, 24]);
    expect(mealFromMemory("ek katori dal aur 2 roti", memory)).toBeNull();
    expect(mealFromMemory("dal", memory)).toBeNull();
    expect(mealFromMemory("ek katori dal", toMemory([food({ calories: null, source: "corrected" })]))).toBeNull();
    expect(mealFromMemory("", memory)).toBeNull();
  });
  it("guesses the meal from the clock", () => {
    expect(["08:00", "13:30", "17:00", "21:00", "01:00"].map(mealKindAt)).toEqual(["breakfast", "lunch", "snack", "dinner", "dinner"]);
  });
});

describe("weekly numbers", () => {
  const m = (day: string, protein_g: number | null) => meal(`${day}T07:00:00Z`, protein_g === null ? [] : [food({ protein_g, calories: 1000 })]);
  it("averages over logged days only and compares with last week", () => {
    const r = recap("2026-12-30", [m("2026-12-28", 100), m("2026-12-28", 20), m("2026-12-30", 60), m("2026-12-29", null), m("2026-12-22", 70)],
      [{ finished_at: "2026-12-29T13:00:00Z" }, { finished_at: "2026-12-27T18:29:00Z" }], IST);
    expect(r.thisWeek).toEqual({ protein: 90, calories: 1500, loggedDays: 2, workouts: 1 });
    expect(r.lastWeek).toEqual({ protein: 70, calories: 1000, loggedDays: 1, workouts: 1 });
    expect(change(r.thisWeek.protein, r.lastWeek.protein, "g")).toBe("20 g more than last week");
  });
  it("puts Sunday 11:59 pm and Monday 12:00 am in different weeks", () => {
    const r = recap("2026-12-28", [], [{ finished_at: "2026-12-27T18:29:59Z" }, { finished_at: "2026-12-27T18:30:00Z" }], IST);
    expect([r.lastWeek.workouts, r.thisWeek.workouts]).toEqual([1, 1]);
  });
  it("does not compare with an empty week", () => {
    const r = recap("2026-12-30", [], [], IST);
    expect(r.thisWeek.protein).toBeNull();
    expect(change(90, null)).toBeNull();
    expect(change(2, 2)).toBe("same as last week");
  });
});

describe("trainer links", () => {
  const now = new Date("2026-12-29T10:00:00Z");
  it("opens only before it expires and when it is not stopped", () => {
    expect(linkIsOpen({ expires_at: "2026-12-29T10:00:01Z", stopped_at: null }, now)).toBe(true);
    expect(linkIsOpen({ expires_at: "2026-12-29T10:00:00Z", stopped_at: null }, now)).toBe(false);
    expect(linkIsOpen({ expires_at: "2027-01-05T00:00:00Z", stopped_at: "2026-12-29T09:00:00Z" }, now)).toBe(false);
    expect(linkIsOpen(undefined, now)).toBe(false);
    expect(linkIsOpen({ expires_at: "nonsense", stopped_at: null }, now)).toBe(false);
  });
});

describe("the message for the trainer", () => {
  const data: DayData = {
    day: "2026-12-29",
    meals: [
      meal("2026-12-29T03:00:00Z", [food({ name: "Eggs", amount: 4, unit: "piece", protein_g: 24 }), food({ name: "Brown bread", amount: 2, unit: "slice", protein_g: 8 })], { kind: "breakfast" }),
      meal("2026-12-29T08:00:00Z", [food({ assumed: true, protein_g: 10 }), food({ name: "Paneer", amount: 100, unit: "gram", protein_g: 20 })]),
      meal("2026-12-29T14:00:00Z", [], { kind: "dinner", photo_path: "x/y.jpg" }),
    ],
    workouts: [{ id: "w", title: "Leg day", started_at: "", finished_at: "", exercises: [
      { name: "Leg press", sets: [set(15, 40), set(15, 40), set(15, 40)] },
      { name: "Leg extension", sets: [set(15, 25), set(15, 30), set(15, 35)] },
    ] }],
  };
  it("matches the shape in the PRD", () => {
    expect(whatsappMessage({ name: "Naytik", proteinGoal: 120 }, data, "https://x.test/d/abc")).toBe(`Naytik, Tue 29 Dec

Food: about 62 g protein of 120 g
- Breakfast: 4 eggs, 2 slices brown bread
- Lunch: dal, 100 g paneer
- Dinner: photo only, not counted yet

Workout: Leg day
- Leg press: 3 x 15 at 40 kg
- Leg extension: 15 at 25, 30, 35 kg

Photos and details: https://x.test/d/abc`);
  });
  it("survives special letters in the WhatsApp address", () => {
    const text = "Dal & roti #1 100% 🙂\nनमस्ते";
    expect(new URL(whatsappUrl(text)).searchParams.get("text")).toBe(text);
  });
  it("describes mixed sets and items", () => {
    expect(describeSets([set(15, 25), set(12, 30)])).toBe("15 at 25 kg, 12 at 30 kg");
    expect(describeSets([set(20, null), set(20, null)])).toBe("2 x 20 bodyweight");
    expect(describeSets([set(10, 25), set(10, 50, "lb")])).toBe("10 at 25 kg, 10 at 50 lb");
    expect(describeItem(food({ name: "Roti", unit: "roti" }))).toBe("2 roti");
    expect(describeItem(food({ name: "Boiled egg", unit: "piece", amount: 4 }))).toBe("4 boiled eggs");
  });
  it("keeps the spoken summary short, whatever is logged", () => {
    const long: DayData = { ...data, workouts: Array.from({ length: 5 }, () => ({ ...data.workouts[0], title: "A very long workout name ".repeat(2) })) };
    for (const language of ["hi", "en"] as const) for (const d of [data, long, { day: data.day, meals: [], workouts: [] }]) {
      const text = spokenSummary({ name: "Naytik Shah", proteinGoal: 120 }, d, language);
      expect(text.length).toBeLessThanOrEqual(SPOKEN_LIMIT);
      expect(text.length).toBeGreaterThan(20);
    }
  });
});

describe("supplements", () => {
  it("shows what is due or ticked, in time order, and keeps the rest for later", () => {
    const s = (name: string, at_time: string, taken = false) => ({ id: name, name, at_time, taken });
    const out = sortSupplements([s("Later", "21:00:00"), s("Now", "09:00:00"), s("Done", "08:00:00", true)], "09:00");
    expect(out.now.map((x) => x.name)).toEqual(["Done", "Now"]);
    expect(out.later.map((x) => x.name)).toEqual(["Later"]);
  });
});
