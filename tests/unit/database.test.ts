import { readdirSync, readFileSync } from "node:fs";
import { PGlite as PGliteDatabase, type PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";
import { localDb, openLocalDatabase } from "@/lib/data/local-db";
import type { Db } from "@/lib/data/types";

const A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const uuid = () => crypto.randomUUID();

let pg: PGlite;
let a: Db, b: Db, c: Db, server: Db;

const workout = (id: string, extra = {}) => ({
  id, title: "Leg day", routine_id: null, started_at: "2026-12-29T12:00:00Z", finished_at: "2026-12-29T13:00:00Z",
  sets: [
    { exercise_id: "leg_press", exercise_order: 0, set_order: 0, reps: 15, weight: 40, unit: "kg", bodyweight: false },
    { exercise_id: "push_up", exercise_order: 1, set_order: 0, reps: 20, weight: null, unit: "kg", bodyweight: true },
  ],
  ...extra,
});
const meal = (id: string, extra = {}) => ({
  id, eaten_at: "2026-12-29T07:00:00Z", kind: "lunch", photo_path: null, note: "", remember: [],
  items: [{ position: 0, name: "Dal", amount: 2, unit: "katori", grams: 300, protein_g: 14, calories: 220, source: "estimated", assumed: false }],
  ...extra,
});

beforeAll(async () => {
  pg = await openLocalDatabase();
  for (const id of [A, B, C]) await pg.query("insert into auth.users (id, email) values ($1, $2)", [id, `${id[0]}@x.test`]);
  [a, b, c] = [A, B, C].map((userId) => localDb(pg, { userId }));
  server = localDb(pg, "service");
  await a.update("profiles", { name: "Asha" }, { eq: { id: A } });
});

describe("supabase/setup-all.sql", () => {
  it("is up to date with the migrations and runs in one go", async () => {
    const folder = "supabase/migrations";
    const all = readFileSync("supabase/setup-all.sql", "utf8");
    for (const f of readdirSync(folder)) expect(all).toContain(readFileSync(`${folder}/${f}`, "utf8"));
    const fresh = new PGliteDatabase();
    await fresh.exec(readFileSync("supabase/local/supabase-stand-in.sql", "utf8"));
    await fresh.exec(all);
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from public.exercises")).rows[0].n).toBe(131);
    await fresh.close();
  });
});

describe("security rules", () => {
  it("has row-level security on every table", async () => {
    const { rows } = await pg.query<{ relname: string }>(
      `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and relkind = 'r' and not relrowsecurity and relname <> '_local_migrations'`);
    expect(rows).toEqual([]);
  });

  it("gives visitors who are not signed in nothing", async () => {
    const { rows } = await pg.query<{ relname: string }>(
      `select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and relkind = 'r' and relname <> '_local_migrations'
         and has_table_privilege('anon', c.oid, 'select, insert, update, delete')`);
    expect(rows).toEqual([]);
    const fns = await pg.query(
      `select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
       where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')`);
    expect(fns.rows).toEqual([]);
  });

  it("keeps two accounts fully apart", async () => {
    const w = uuid(), m = uuid(), r = uuid(), s = uuid();
    await a.rpc("save_workout", { p: workout(w) });
    await a.rpc("save_meal", { p: meal(m, { remember: [{ food_key: "dal", unit: "katori", name: "Dal", grams: 150, protein_g: 9, calories: 120 }] }) });
    await a.rpc("save_routine", { p: { id: r, name: "Legs", exercise_ids: ["leg_press"] } });
    await a.insert("supplements", [{ id: s, name: "Creatine", at_time: "09:00" }]);
    await a.insert("supplement_logs", [{ supplement_id: s, day: "2026-12-29" }]);
    await a.insert("share_links", [{ day: "2026-12-29", code_hash: "h1", expires_at: "2027-01-05T00:00:00Z" }]);
    await a.insert("exercises", [{ name: "Asha special", owner: A }]);
    const tables = ["workouts", "workout_sets", "meals", "meal_items", "food_memory", "routines", "routine_exercises", "supplements", "supplement_logs", "share_links"];
    for (const t of tables) {
      expect((await a.select(t)).length, `${t} for A`).toBeGreaterThan(0);
      expect(await b.select(t), `${t} for B`).toEqual([]);
    }
    expect((await b.select<{ id: string }>("profiles")).map((p) => p.id)).toEqual([B]);
    expect(await b.select("exercises", { eq: { name: "Asha special" } })).toEqual([]);

    // B tries to change A's rows
    await b.update("meals", { note: "hacked" }, { eq: { id: m } });
    await b.remove("workouts", { eq: { id: w } });
    await expect(b.rpc("save_meal", { p: meal(m, { note: "hacked" }) })).rejects.toThrow();
    await expect(b.rpc("save_routine", { p: { id: r, name: "x", exercise_ids: [] } })).rejects.toThrow();
    expect((await a.select<{ note: string }>("meals", { eq: { id: m } }))[0].note).toBe("");
    expect((await a.select("workouts", { eq: { id: w } })).length).toBe(1);

    // B tries to attach rows to A's meal or write as A
    await expect(b.insert("meal_items", [{ meal_id: m, user_id: B, position: 5, name: "x" }])).rejects.toThrow();
    await expect(b.insert("meals", [{ user_id: A, eaten_at: "2026-12-29T07:00:00Z", kind: "lunch" }])).rejects.toThrow();
    // B tries to point a meal at A's photo folder
    await expect(b.rpc("save_meal", { p: meal(uuid(), { photo_path: `${A}/secret.jpg` }) })).rejects.toThrow();
  });

  it("does not let people change built-in exercises, AI usage or server functions", async () => {
    await a.update("exercises", { name: "hacked" }, { eq: { id: "leg_press" } });
    expect((await a.select<{ name: string }>("exercises", { eq: { id: "leg_press" } }))[0].name).toBe("Leg press");
    await expect(a.insert("exercises", [{ id: "own_zzz", name: "For all" }])).rejects.toThrow();
    await expect(a.insert("ai_usage", [{ user_id: A, kind: "x" }])).rejects.toThrow();
    await expect(a.remove("ai_usage", { eq: { user_id: A } })).rejects.toThrow();
    await expect(a.rpc("claim_ai_call", { p_user: A, p_kind: "x", p_since: "2026-01-01", p_user_limit: 9, p_app_limit: 9 })).rejects.toThrow();
  });

  it("keeps files in each person's own folder", async () => {
    const as = async (userId: string, sql: string) =>
      pg.transaction(async (tx) => {
        await tx.query("select set_config('request.user_id', $1, true)", [userId]);
        await tx.exec("set local role authenticated");
        return tx.query(sql);
      });
    await as(A, `insert into storage.objects (bucket_id, name) values ('meal-photos', '${A}/1.jpg')`);
    await expect(as(B, `insert into storage.objects (bucket_id, name) values ('meal-photos', '${A}/2.jpg')`)).rejects.toThrow();
    expect((await as(B, "select * from storage.objects")).rows).toEqual([]);
    expect((await as(A, "select * from storage.objects")).rows.length).toBe(1);
    expect((await pg.query("select * from storage.buckets where public")).rows).toEqual([]);
  });
});

describe("saving", () => {
  it("creates one workout when Save is sent twice", async () => {
    const id = uuid();
    await Promise.all([b.rpc("save_workout", { p: workout(id) }), b.rpc("save_workout", { p: workout(id) })]);
    expect((await b.select("workouts")).length).toBe(1);
    expect((await b.select("workout_sets")).length).toBe(2);
  });

  it("keeps the newest numbers when a workout is changed and saved again, but never touches another person's", async () => {
    const id = uuid();
    await c.rpc("save_workout", { p: workout(id) });
    await c.rpc("save_workout", { p: workout(id, { title: "Legs", sets: [{ exercise_id: "leg_press", exercise_order: 0, set_order: 0, reps: 12, weight: 60, unit: "kg", bodyweight: false }] }) });
    expect((await c.select<{ title: string }>("workouts", { eq: { id } })).map((w) => w.title)).toEqual(["Legs"]);
    expect((await c.select<{ reps: number }>("workout_sets", { eq: { workout_id: id } })).map((s) => s.reps)).toEqual([12]);
    await expect(b.rpc("save_workout", { p: workout(id) })).rejects.toThrow();
    expect((await c.select("workout_sets", { eq: { workout_id: id } })).length).toBe(1);
    await c.remove("workouts", { eq: { id } });
  });

  it("saves nothing when one set is wrong", async () => {
    const id = uuid();
    const bad = workout(id);
    bad.sets[1] = { ...bad.sets[1], reps: 0 };
    await expect(b.rpc("save_workout", { p: bad })).rejects.toThrow();
    expect(await b.select("workouts", { eq: { id } })).toEqual([]);
  });

  it("creates one meal when Save is sent twice, and edits replace the items", async () => {
    const id = uuid();
    await b.rpc("save_meal", { p: meal(id) });
    await b.rpc("save_meal", { p: meal(id, { note: "edited" }) });
    expect((await b.select<{ note: string }>("meals")).map((m) => m.note)).toEqual(["edited"]);
    expect((await b.select("meal_items")).length).toBe(1);
  });

  it("returns the sets from the latest workout only", async () => {
    await b.rpc("save_workout", { p: workout(uuid(), {
      started_at: "2026-12-30T12:00:00Z", finished_at: "2026-12-30T13:00:00Z",
      sets: [{ exercise_id: "leg_press", exercise_order: 0, set_order: 0, reps: 12, weight: 45, unit: "kg", bodyweight: false }] }) });
    const last = await b.rpc<Record<string, { sets: { reps: number; weight: number }[] }>>("last_sets");
    expect(last.leg_press.sets).toEqual([{ reps: 12, weight: 45, unit: "kg", bodyweight: false }]);
    expect(last.push_up.sets[0].reps).toBe(20);
  });

  it("keeps the workout when its routine is deleted", async () => {
    const r = uuid(), w = uuid();
    await a.rpc("save_routine", { p: { id: r, name: "Temp", exercise_ids: ["leg_press", "push_up"] } });
    await a.rpc("save_workout", { p: workout(w, { routine_id: r }) });
    await a.remove("routines", { eq: { id: r } });
    expect((await a.select<{ routine_id: string | null }>("workouts", { eq: { id: w } }))[0].routine_id).toBeNull();
  });
});

describe("AI limits", () => {
  it("blocks at the person's limit and at the app limit, even when calls arrive together", async () => {
    const claim = (u: string, user = 3, app = 5) =>
      server.rpc<{ id?: string; blocked?: string }>("claim_ai_call", { p_user: u, p_kind: "t", p_since: "2026-01-01T00:00:00Z", p_user_limit: user, p_app_limit: app });
    const first = await Promise.all(Array.from({ length: 5 }, () => claim(A)));
    expect(first.filter((r) => r.id).length).toBe(3);
    expect(first.filter((r) => r.blocked === "user").length).toBe(2);
    await claim(B); await claim(B);
    expect(await claim(C)).toEqual({ blocked: "app" });
  });
});

describe("friend group", () => {
  it("shares only name, routine title and time, and only inside the group", async () => {
    const g = await a.rpc<{ code: string }>("create_group", { p_name: "Gym gang" });
    expect(g.code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);
    await expect(b.rpc("join_group", { p_code: "WRONG123" })).rejects.toThrow(/group_not_found/);
    await b.rpc("join_group", { p_code: g.code.toLowerCase() });
    await expect(b.rpc("join_group", { p_code: g.code })).rejects.toThrow(/already_in_group/);
    await a.rpc("save_workout", { p: workout(uuid()) });
    const events = await b.select<Record<string, unknown>>("group_events", { columns: "id,member_name,routine_title,happened_at" });
    expect(events.map((e) => [e.member_name, e.routine_title])).toEqual([["Asha", "Leg day"]]);
    await expect(b.select("group_events")).rejects.toThrow(); // user_id and workout_id are closed columns
    expect(await c.select("group_events", { columns: "id" })).toEqual([]);
    expect(await c.select("groups", { columns: "id" })).toEqual([]);
    await expect(b.insert("group_events", [{ member_name: "Fake" }])).rejects.toThrow();
    const board = await b.rpc<{ name: string; me: boolean; times: string[] }[]>("group_board");
    expect(board.map((m) => [m.name, m.me, m.times.length, Object.keys(m).sort().join()])).toEqual([["Asha", false, 1, "me,name,times"], [board[1].name, true, 0, "me,name,times"]]);
    expect(await c.rpc("group_board")).toEqual([]);
    // Friends still cannot see each other's data
    expect((await b.select<{ user_id: string }>("workouts")).every((w) => w.user_id === B)).toBe(true);
    await a.rpc("leave_group");
    expect(await b.select("group_events", { columns: "id" })).toEqual([]);
  });
});

describe("deleting an account", () => {
  it("removes every row that belonged to it", async () => {
    await a.rpc("save_workout", { p: workout(uuid(), { sets: [
      { exercise_id: (await a.select<{ id: string }>("exercises", { eq: { name: "Asha special" } }))[0].id,
        exercise_order: 0, set_order: 0, reps: 5, weight: 5, unit: "kg", bodyweight: false }] }) });
    await pg.query("delete from auth.users where id = $1", [A]);
    for (const t of ["workouts", "workout_sets", "meals", "meal_items", "routines", "routine_exercises", "supplements", "supplement_logs", "share_links", "food_memory"])
      expect((await pg.query(`select 1 from public.${t} where user_id = $1`, [A])).rows, t).toEqual([]);
  });
});
