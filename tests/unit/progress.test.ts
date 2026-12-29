import { describe, expect, it } from "vitest";
import { badges, longestStreak, newBests, nextWeight, weekStreak } from "@/lib/logic/progress";
import type { SavedSet } from "@/lib/logic/workout";

const IST = "Asia/Kolkata";
const at = (...days: string[]) => days.map((d) => `${d}T06:00:00Z`);
const set = (reps: number, weight: number | null, unit: "kg" | "lb" = "kg") => ({ exercise_id: "leg_press", reps, weight, unit, bodyweight: weight === null });
const three = (...weeks: string[]) => weeks.flatMap((w) => at(`2026-${w}`, `2026-${w}`, `2026-${w}`));

describe("weekly streak", () => {
  it("counts full weeks in a row and never fails the running week", () => {
    expect(weekStreak([...three("12-16", "12-23"), ...at("2026-12-28", "2026-12-29")], "2026-12-29", IST)).toEqual({ thisWeek: 2, weeks: 2 });
    expect(weekStreak([...three("12-16", "12-23", "12-28")], "2026-12-29", IST)).toEqual({ thisWeek: 3, weeks: 3 });
    expect(weekStreak([...three("12-09", "12-23")], "2026-12-29", IST)).toEqual({ thisWeek: 0, weeks: 1 });
    expect(weekStreak([], "2026-12-29", IST)).toEqual({ thisWeek: 0, weeks: 0 });
  });
  it("uses the user's own time zone for the start of the week", () => {
    expect(weekStreak(["2026-12-27T19:00:00Z"], "2026-12-29", IST).thisWeek).toBe(1); // already Monday in India
    expect(weekStreak(["2026-12-27T18:00:00Z"], "2026-12-29", IST).thisWeek).toBe(0);
  });
  it("remembers the longest streak for the badge", () => {
    expect(longestStreak(three("11-02", "11-09", "11-16", "11-23", "12-28"), IST)).toBe(4);
    expect(longestStreak([], IST)).toBe(0);
  });
});

describe("personal bests", () => {
  it("needs an earlier time and a heavier weight", () => {
    expect(newBests([], [set(10, 40)])).toEqual([]);
    expect(newBests([set(10, 40)], [set(10, 40)])).toEqual([]);
    expect(newBests([set(10, 40)], [set(10, 42.5), set(8, 45)])).toEqual([{ exercise_id: "leg_press", weight: "45 kg" }]);
    expect(newBests([set(10, 40)], [set(10, 88, "lb")])).toEqual([]); // 39.9 kg
    expect(newBests([set(10, null)], [set(12, null)])).toEqual([]);
  });
});

describe("gentle weight idea", () => {
  const s = (reps: number, weight: number | null, unit: "kg" | "lb" = "kg"): SavedSet => set(reps, weight, unit);
  it("only when every set went as well as the time before", () => {
    expect(nextWeight([s(15, 40), s(15, 40)], [s(15, 40), s(12, 40)])).toBe("42.5 kg");
    expect(nextWeight([s(15, 40), s(10, 40)], [s(15, 40), s(12, 40)])).toBeNull();
    expect(nextWeight([s(15, 40)], [s(15, 40), s(12, 40)])).toBeNull();
    expect(nextWeight([s(15, 40)], undefined)).toBeNull();
    expect(nextWeight([s(15, null)], [s(12, null)])).toBeNull();
    expect(nextWeight([s(15, 35)], [s(15, 40)])).toBeNull();
    expect(nextWeight([s(10, 90, "lb")], [s(10, 90, "lb")])).toBe("95 lb");
  });
});

it("gives six badges and says how to earn the locked ones", () => {
  const list = badges({ workouts: 7, longest: 1, best: true, proteinDays: 2 });
  expect(list.map((b) => b.earned)).toEqual([true, true, false, false, true, false]);
  expect(list[2].how).toContain("7 of 25");
});
