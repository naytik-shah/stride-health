import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import info from "@/lib/logic/exercise-info.json";
import { infoOf, searchExercises } from "@/lib/logic/exercise-info";
import type { Exercise } from "@/lib/logic/workout";

const sql = readFileSync("supabase/setup-all.sql", "utf8");
const list: Exercise[] = [...sql.matchAll(/^ {2}\('(\w+)', '((?:[^']|'')+)', '\{(.*?)\}', '([\w ]+)', (true|false)\)/gm)].map((m) => ({
  id: m[1], name: m[2].replaceAll("''", "'"), other_names: [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]), body_part: m[4], bodyweight: m[5] === "true", owner: null,
}));

describe("exercise library", () => {
  it("has details for every exercise, and every photo exists", () => {
    expect(list).toHaveLength(131);
    expect(new Set(list.map((e) => e.name.toLowerCase())).size).toBe(131);
    for (const e of list) {
      const about = infoOf(e.id);
      expect(about?.steps, e.id).toHaveLength(3);
      if (about!.photos) for (const n of [0, 1]) expect(existsSync(`public/exercises/${e.id}-${n}.webp`), e.id).toBe(true);
    }
    expect(Object.keys(info)).toHaveLength(131);
  });
  it("finds words, not only names", () => {
    const names = (q: string) => searchExercises(list, q).map((e) => e.name);
    expect(names("chest machine")).toContain("Chest press machine");
    expect(names("back pulley")).toContain("Lat pulldown");
    expect(names("leg press")[0]).toBe("Leg press");
    expect(names("zzz")).toEqual([]);
  });
});
