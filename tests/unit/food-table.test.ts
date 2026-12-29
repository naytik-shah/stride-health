import { describe, expect, it } from "vitest";
import { applyMemory, foodTitle, itemNumbers, numbersLine, toMemory, totals, type FoodItem } from "@/lib/logic/food";
import { FOODS, fromTable } from "@/lib/logic/food-table";

// What the AI might send: right food and amount, wrong numbers.
const said = (o: Partial<FoodItem>): FoodItem => ({ name: "Paneer", amount: 100, unit: "gram", grams: 100, protein_g: 25, carbs_g: null, fat_g: null, calories: 400, source: "estimated", assumed: false, ...o });

describe("food table", () => {
  it("works out paneer from the table, not from the AI", () => {
    expect(fromTable(said({}))).toMatchObject({ protein_g: 18.9, carbs_g: 2.4, fat_g: 24.8, calories: 305, from_table: true });
    expect(fromTable(said({ amount: 200 })).protein_g).toBeCloseTo(37.8);
    expect(foodTitle(said({}))).toBe("Paneer, 100 g");
    expect(itemNumbers(fromTable(said({})))).toBe("19 g protein, 2 g carbs, 25 g fat, 305 calories");
  });
  it("knows katori, roti, pieces and other names", () => {
    expect(fromTable(said({ name: "Roti", amount: 2, unit: "roti" })).grams).toBe(80);
    expect(fromTable(said({ name: "eggs", amount: 4, unit: "piece" })).grams).toBe(200);
    expect(fromTable(said({ name: "Dal", amount: 1, unit: "katori" })).grams).toBe(150);
  });
  it("keeps the AI estimate for unknown foods, and the user's own numbers always", () => {
    expect(fromTable(said({ name: "Paneer butter masala" }))).toMatchObject({ protein_g: 25 });
    const mine = said({ protein_g: 21, source: "corrected" });
    expect(fromTable(mine)).toEqual(mine);
    expect(applyMemory([fromTable(said({}))], toMemory([mine]))[0]).toMatchObject({ protein_g: 21, fat_g: 24.8, source: "corrected", from_table: false });
  });
  it("says not recorded for old meals, never zero", () => {
    expect(numbersLine(totals([said({})]))).toBe("25 g protein, 400 calories. Carbs and fat not recorded");
  });
  it("has believable rows with a source", () => {
    const names = FOODS.flatMap((f) => [f.name, ...f.other].map((n) => n.toLowerCase()));
    expect(new Set(names).size).toBe(names.length);
    for (const f of FOODS) {
      expect(f.source.length).toBeGreaterThan(10);
      const energy = f.protein * 4 + f.carbs * 4 + f.fat * 9;
      expect(Math.abs(energy - f.calories), f.name).toBeLessThan(Math.max(30, f.calories * 0.2));
    }
  });
});
