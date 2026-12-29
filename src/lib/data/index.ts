// The one set of functions every screen uses for data and sign-in.
// It works the same with Supabase and with the local version.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { cache } from "react";
import { APP } from "@/config/app";
import { addDays, clockOf, dayOf, dayRange, momentAt, safeTimeZone, weekStart, type Day } from "@/lib/logic/time";
import { foodKey, toMemory, type FoodItem, type Meal, type MealKind, type MemoryRow, type SaveMeal } from "@/lib/logic/food";
import { linkIsOpen, type ShareLink } from "@/lib/logic/share";
import type { DayData, DayWorkout } from "@/lib/logic/summary";
import type { Supplement } from "@/lib/logic/supplements";
import { badges, longestStreak, newBests, nextWeight, weekStreak, type Badge, type WeekStreak } from "@/lib/logic/progress";
import { recap, type Recap } from "@/lib/logic/week";
import type { Exercise, LastSets, SavedSet, SaveWorkout } from "@/lib/logic/workout";
import { getBackend, NotSetUp } from "./backend";
import type { Bucket, Db, User } from "./types";

export type { User } from "./types";

export class SignedOut extends Error {
  constructor() {
    super("Please sign in again.");
    this.name = "SignedOut";
  }
}

export interface Profile {
  id: string;
  name: string;
  trainer_name: string;
  protein_goal: number | null;
  calorie_goal: number | null;
  supplements_on: boolean;
  time_zone: string;
  setup_done: boolean;
}

/** The signed-in person, or null. */
export const currentUser = cache(async (): Promise<User | null> => (await getBackend()).auth.currentUser());

/** Like currentUser, but a missing setup counts as "not signed in". The welcome screen then explains it. */
export async function visitor(): Promise<User | null> {
  try {
    return await currentUser();
  } catch (error) {
    if (error instanceof NotSetUp) return null;
    throw error;
  }
}

/** For pages: sends visitors to the welcome screen. */
export async function requireUser(): Promise<User> {
  const user = await visitor();
  if (!user) redirect("/welcome");
  return user;
}

const session = cache(async () => {
  const backend = await getBackend();
  const user = await currentUser();
  if (!user) throw new SignedOut();
  return { backend, user, db: await backend.db(user) };
});

/** Names of missing settings, for the welcome screen. Never their values. */
export async function missingSettings(): Promise<string[]> {
  try {
    await getBackend();
    return [];
  } catch (error) {
    if (error instanceof NotSetUp) return error.missing;
    throw error;
  }
}

export const auth = async () => (await getBackend()).auth;

// ---------- Profile ----------

export const getProfile = cache(async (): Promise<Profile> => {
  const { db, user } = await session();
  const [row] = await db.select<Profile>("profiles", { eq: { id: user.id } });
  if (!row) throw new SignedOut();
  return { ...row, time_zone: safeTimeZone(row.time_zone) };
});

export async function updateProfile(values: Partial<Omit<Profile, "id">>) {
  const { db, user } = await session();
  await db.update("profiles", values, { eq: { id: user.id } });
}

export async function today(): Promise<{ day: Day; clock: string; zone: string }> {
  const { time_zone: zone } = await getProfile();
  const now = new Date();
  return { day: dayOf(now, zone), clock: clockOf(now, zone), zone };
}

// ---------- Exercises and routines ----------

export const listExercises = cache(async (): Promise<Exercise[]> => {
  const { db } = await session();
  return db.select<Exercise>("exercises", { columns: "id,name,other_names,body_part,bodyweight,owner", order: [["name", "asc"]] });
});

export async function addExercise(input: { name: string; body_part: string; bodyweight: boolean }): Promise<Exercise> {
  const { db, user } = await session();
  const all = await listExercises();
  const same = all.find((e) => e.name.toLowerCase() === input.name.toLowerCase());
  if (same) return same;
  const row = { id: `own_${crypto.randomUUID()}`, ...input, other_names: [], owner: user.id };
  await db.insert("exercises", [row]);
  return row;
}

export interface Routine {
  id: string;
  name: string;
  exerciseIds: string[];
}

export const listRoutines = cache(async (): Promise<Routine[]> => {
  const { db, user } = await session();
  const [routines, links] = await Promise.all([
    db.select<{ id: string; name: string }>("routines", { columns: "id,name", eq: { user_id: user.id }, order: [["created_at", "asc"]] }),
    db.select<{ routine_id: string; exercise_id: string }>("routine_exercises", { columns: "routine_id,exercise_id,position", eq: { user_id: user.id }, order: [["routine_id", "asc"], ["position", "asc"]] }),
  ]);
  return routines.map((r) => ({ ...r, exerciseIds: links.filter((l) => l.routine_id === r.id).map((l) => l.exercise_id) }));
});

export async function saveRoutine(routine: Routine) {
  const { db } = await session();
  await db.rpc("save_routine", { p: { id: routine.id, name: routine.name, exercise_ids: routine.exerciseIds } });
}

export async function deleteRoutine(id: string) {
  const { db, user } = await session();
  await db.remove("routines", { eq: { id, user_id: user.id } });
}

// ---------- Workouts ----------

export async function lastSets(): Promise<LastSets> {
  const { db } = await session();
  return db.rpc<LastSets>("last_sets");
}

export async function saveWorkout(workout: SaveWorkout) {
  const { db } = await session();
  await db.rpc("save_workout", { p: workout });
}

export async function deleteWorkout(id: string) {
  const { db, user } = await session();
  await db.remove("workouts", { eq: { id, user_id: user.id } });
}

// ---------- Meals ----------

interface MealRow { id: string; eaten_at: string; kind: MealKind; photo_path: string | null; note: string }
interface ItemRow extends FoodItem { meal_id: string }

const MEAL_COLUMNS = "id,eaten_at,kind,photo_path,note";
const ITEM_COLUMNS = "meal_id,position,name,amount,unit,grams,protein_g,carbs_g,fat_g,calories,source,assumed,from_table";

async function attachItems(db: Db, userId: string, rows: MealRow[]): Promise<Meal[]> {
  const items = await selectInParts<ItemRow>(db, "meal_items", ITEM_COLUMNS, "meal_id", rows.map((r) => r.id), userId, [["meal_id", "asc"], ["position", "asc"]]);
  const byMeal = new Map<string, FoodItem[]>();
  for (const { meal_id, name, amount, unit, grams, protein_g, carbs_g, fat_g, calories, source, assumed, from_table } of items) {
    const list = byMeal.get(meal_id) ?? [];
    list.push({ name, amount, unit, grams, protein_g, carbs_g, fat_g, calories, source, assumed, from_table });
    byMeal.set(meal_id, list);
  }
  return rows.map((r) => ({ ...r, items: byMeal.get(r.id) ?? [] }));
}

/** Long id lists make web addresses too long, so ask in parts of 100. */
async function selectInParts<T>(db: Db, table: string, columns: string, column: string, ids: string[], userId: string, order: [string, "asc" | "desc"][]): Promise<T[]> {
  const parts: Promise<T[]>[] = [];
  for (let i = 0; i < ids.length; i += 100)
    parts.push(db.select<T>(table, { columns, in: { [column]: ids.slice(i, i + 100) }, eq: { user_id: userId }, order }));
  return (await Promise.all(parts)).flat();
}

async function mealsBetween(db: Db, userId: string, from: string, to: string): Promise<Meal[]> {
  const rows = await db.select<MealRow>("meals", {
    columns: MEAL_COLUMNS, eq: { user_id: userId }, gte: { eaten_at: from }, lt: { eaten_at: to }, order: [["eaten_at", "asc"], ["id", "asc"]],
  });
  return attachItems(db, userId, rows);
}

export async function getMeal(id: string): Promise<(Meal & { photoUrl: string | null }) | null> {
  const { db, user } = await session();
  const rows = await db.select<MealRow>("meals", { columns: MEAL_COLUMNS, eq: { id, user_id: user.id } });
  if (!rows.length) return null;
  const [meal] = await attachItems(db, user.id, rows);
  return { ...meal, photoUrl: meal.photo_path ? await fileLink("meal-photos", meal.photo_path) : null };
}

export async function saveMeal(meal: SaveMeal) {
  const { db, user, backend } = await session();
  const [before] = await db.select<MealRow>("meals", { columns: MEAL_COLUMNS, eq: { id: meal.id, user_id: user.id } });
  await db.rpc("save_meal", {
    p: { ...meal, items: meal.items.map((i, position) => ({ ...i, position })), remember: toMemory(meal.items) },
  });
  if (before?.photo_path && before.photo_path !== meal.photo_path)
    await (await backend.files(user)).remove("meal-photos", [before.photo_path]).catch(() => {});
}

export async function deleteMeal(id: string) {
  const { db, user, backend } = await session();
  const [row] = await db.select<MealRow>("meals", { columns: MEAL_COLUMNS, eq: { id, user_id: user.id } });
  await db.remove("meals", { eq: { id, user_id: user.id } });
  if (row?.photo_path) await (await backend.files(user)).remove("meal-photos", [row.photo_path]).catch(() => {});
}

export async function foodMemory(): Promise<MemoryRow[]> {
  const { db, user } = await session();
  return db.select<MemoryRow>("food_memory", { columns: "food_key,unit,name,grams,protein_g,carbs_g,fat_g,calories", eq: { user_id: user.id }, order: [["food_key", "asc"], ["unit", "asc"]] });
}

/** For "log again": the latest different meals, and what was eaten yesterday. */
export async function mealsToRepeat(): Promise<{ recent: Meal[]; yesterday: Meal[] }> {
  const { db, user } = await session();
  const { day, zone } = await today();
  const from = dayRange(addDays(day, -14), zone).from;
  const meals = (await mealsBetween(db, user.id, from, dayRange(day, zone).to)).filter((m) => m.items.length).reverse();
  const seen = new Set<string>();
  const recent = meals.filter((m) => {
    const key = m.items.map((i) => `${foodKey(i.name)}:${i.amount}:${i.unit}`).sort().join("|");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).slice(0, 6);
  return { recent, yesterday: meals.filter((m) => dayOf(m.eaten_at, zone) === addDays(day, -1)).reverse() };
}

// ---------- Files ----------

export async function savePhoto(photoId: string, bytes: Uint8Array, type: string): Promise<string> {
  const { user, backend } = await session();
  const ending = type === "image/png" ? "png" : type === "image/webp" ? "webp" : "jpg";
  const path = `${user.id}/${photoId}.${ending}`;
  await (await backend.files(user)).save("meal-photos", path, bytes, type);
  return path;
}

async function fileLink(bucket: Bucket, path: string): Promise<string | null> {
  const { user, backend } = await session();
  return (await backend.files(user)).link(bucket, path, 60 * 60);
}

/** Gives a link to audio made earlier for exactly this text, or null. */
export async function savedAudio(key: string): Promise<string | null> {
  const { user, backend } = await session();
  const files = await backend.files(user);
  const path = `${user.id}/${key}.mp3`;
  return (await files.exists("summary-audio", path)) ? files.link("summary-audio", path, 60 * 60) : null;
}

export async function saveAudio(key: string, bytes: Uint8Array, type: string): Promise<string | null> {
  const { user, backend } = await session();
  await (await backend.files(user)).save("summary-audio", `${user.id}/${key}.mp3`, bytes, type);
  return savedAudio(key);
}

// ---------- One day ----------

export interface DayView extends DayData {
  photos: Record<string, string>; // meal id -> short-lived link
}

async function loadDay(db: Db, userId: string, day: Day, zone: string, link: (path: string) => Promise<string | null>): Promise<DayView> {
  const { from, to } = dayRange(day, zone);
  const [meals, workouts] = await Promise.all([
    mealsBetween(db, userId, from, to),
    db.select<Omit<DayWorkout, "exercises">>("workouts", {
      columns: "id,title,started_at,finished_at", eq: { user_id: userId }, gte: { finished_at: from }, lt: { finished_at: to }, order: [["finished_at", "asc"], ["id", "asc"]],
    }),
  ]);
  const sets = await selectInParts<SavedSet & { workout_id: string; exercise_id: string; exercise_order: number }>(
    db, "workout_sets", "workout_id,exercise_id,exercise_order,set_order,reps,weight,unit,bodyweight", "workout_id", workouts.map((w) => w.id), userId,
    [["workout_id", "asc"], ["exercise_order", "asc"], ["set_order", "asc"]]);
  const ids = [...new Set(sets.map((s) => s.exercise_id))];
  const names = new Map((ids.length ? await db.select<{ id: string; name: string; owner: string | null }>("exercises", { columns: "id,name,owner", in: { id: ids } }) : [])
    .filter((e) => !e.owner || e.owner === userId).map((e) => [e.id, e.name]));
  const photos: Record<string, string> = {};
  await Promise.all(meals.map(async (m) => {
    const url = m.photo_path && (await link(m.photo_path));
    if (url) photos[m.id] = url;
  }));
  return {
    day, meals, photos,
    workouts: workouts.map((w) => {
      const mine = sets.filter((s) => s.workout_id === w.id);
      return {
        ...w,
        exercises: [...new Set(mine.map((s) => s.exercise_order))].map((order) => {
          const list = mine.filter((s) => s.exercise_order === order);
          return { name: names.get(list[0].exercise_id) ?? "Exercise", sets: list.map(({ reps, weight, unit, bodyweight }) => ({ reps, weight, unit, bodyweight })) };
        }),
      };
    }),
  };
}

export async function getDay(day: Day): Promise<DayView> {
  const { db, user } = await session();
  const { time_zone } = await getProfile();
  return loadDay(db, user.id, day, time_zone, (path) => fileLink("meal-photos", path));
}

// ---------- History ----------

export interface MonthMark { food: boolean; workout: boolean }

/** Which days of a month ("2026-12") have food or a workout. */
export async function getMonth(month: string): Promise<Record<Day, MonthMark>> {
  const { db, user } = await session();
  const { time_zone: zone } = await getProfile();
  const from = momentAt(`${month}-01`, "00:00", zone).toISOString();
  const next = addDays(`${month}-28`, 4).slice(0, 7);
  const to = momentAt(`${next}-01`, "00:00", zone).toISOString();
  const [meals, workouts] = await Promise.all([
    db.select<{ eaten_at: string }>("meals", { columns: "id,eaten_at", eq: { user_id: user.id }, gte: { eaten_at: from }, lt: { eaten_at: to }, order: [["eaten_at", "asc"], ["id", "asc"]] }),
    db.select<{ finished_at: string }>("workouts", { columns: "id,finished_at", eq: { user_id: user.id }, gte: { finished_at: from }, lt: { finished_at: to }, order: [["finished_at", "asc"], ["id", "asc"]] }),
  ]);
  const marks: Record<Day, MonthMark> = {};
  const mark = (iso: string, key: keyof MonthMark) => {
    const d = dayOf(iso, zone);
    marks[d] = { ...(marks[d] ?? { food: false, workout: false }), [key]: true };
  };
  meals.forEach((m) => mark(m.eaten_at, "food"));
  workouts.forEach((w) => mark(w.finished_at, "workout"));
  return marks;
}

export async function getRecap(): Promise<Recap> {
  const { db, user } = await session();
  const { day, zone } = await today();
  const start = addDays(weekStart(day), -7);
  const { from, to } = dayRange(start, zone, 14);
  const [meals, workouts] = await Promise.all([
    mealsBetween(db, user.id, from, to),
    db.select<{ finished_at: string }>("workouts", { columns: "id,finished_at", eq: { user_id: user.id }, gte: { finished_at: from }, lt: { finished_at: to }, order: [["finished_at", "asc"], ["id", "asc"]] }),
  ]);
  return recap(day, meals, workouts, zone);
}

// ---------- Streak, badges and personal bests: worked out from saved workouts and meals ----------

type ExerciseSet = SavedSet & { workout_id: string; exercise_id: string };
const SET_COLUMNS = "workout_id,exercise_id,exercise_order,set_order,reps,weight,unit,bodyweight";
const allWorkouts = (db: Db, userId: string) => db.select<{ id: string; finished_at: string }>("workouts", {
  columns: "id,finished_at", eq: { user_id: userId }, order: [["finished_at", "asc"], ["id", "asc"]],
});
const setsOfWorkouts = (db: Db, userId: string, ids: string[]) => selectInParts<ExerciseSet>(db, "workout_sets", SET_COLUMNS, "workout_id", ids, userId,
  [["workout_id", "asc"], ["exercise_order", "asc"], ["set_order", "asc"]]);

export async function getStreak(): Promise<WeekStreak> {
  const { db, user } = await session();
  const { day, zone } = await today();
  return weekStreak((await allWorkouts(db, user.id)).map((w) => w.finished_at), day, zone);
}

export async function getBadges(): Promise<Badge[]> {
  const { db, user } = await session();
  const [{ protein_goal: goal, time_zone: zone }, workouts] = await Promise.all([getProfile(), allWorkouts(db, user.id)]);
  const [sets, meals] = await Promise.all([
    setsOfWorkouts(db, user.id, workouts.map((w) => w.id)),
    goal ? mealsBetween(db, user.id, "2000-01-01T00:00:00Z", "2100-01-01T00:00:00Z") : [],
  ]);
  const before: ExerciseSet[] = [];
  let best = false;
  for (const w of workouts) {
    const now = sets.filter((s) => s.workout_id === w.id);
    if (newBests(before, now).length) { best = true; break; }
    before.push(...now);
  }
  const protein = new Map<Day, number>();
  for (const m of meals) protein.set(dayOf(m.eaten_at, zone), (protein.get(dayOf(m.eaten_at, zone)) ?? 0) + m.items.reduce((n, i) => n + (i.protein_g ?? 0), 0));
  return badges({
    workouts: workouts.length, longest: longestStreak(workouts.map((w) => w.finished_at), zone), best,
    proteinDays: goal ? [...protein.values()].filter((p) => p >= goal).length : 0,
  });
}

/** "Leg press 45 kg" for every exercise in this workout that beat all earlier workouts. */
export async function bestsIn(workout: SaveWorkout): Promise<string[]> {
  const { db, user } = await session();
  const ids = [...new Set(workout.sets.map((s) => s.exercise_id))];
  const [before, names] = await Promise.all([
    selectInParts<ExerciseSet>(db, "workout_sets", SET_COLUMNS, "exercise_id", ids, user.id, [["workout_id", "asc"], ["exercise_order", "asc"], ["set_order", "asc"]]),
    listExercises(),
  ]);
  return newBests(before.filter((s) => s.workout_id !== workout.id), workout.sets)
    .map((b) => `${names.find((e) => e.id === b.exercise_id)?.name ?? "Exercise"} ${b.weight}`);
}

/** Exercise id -> "42.5 kg", only where every set went at least as well as the time before. */
export async function weightIdeas(): Promise<Record<string, string>> {
  const { db, user } = await session();
  const workouts = (await db.select<{ id: string }>("workouts", { columns: "id,finished_at", eq: { user_id: user.id }, order: [["finished_at", "desc"], ["id", "asc"]], limit: 30 })).map((w) => w.id);
  const sets = await setsOfWorkouts(db, user.id, workouts);
  const ideas: Record<string, string> = {};
  for (const id of new Set(sets.map((s) => s.exercise_id))) {
    const [last, before] = workouts.map((w) => sets.filter((s) => s.workout_id === w && s.exercise_id === id)).filter((list) => list.length);
    const idea = nextWeight(last, before);
    if (idea) ideas[id] = idea;
  }
  return ideas;
}

// ---------- Trainer links ----------

const hashCode = (code: string) => createHash("sha256").update(code).digest("hex");

/** Makes a new private link to one day. Only a scrambled form of the code is stored. */
export async function createShareCode(day: Day): Promise<string> {
  const { db, user } = await session();
  const code = randomBytes(24).toString("base64url");
  await db.insert("share_links", [{
    user_id: user.id, day, code_hash: hashCode(code), expires_at: new Date(Date.now() + APP.shareLinkDays * 86_400_000).toISOString(),
  }]);
  return code;
}

export async function openShareLinks(): Promise<{ id: string; day: Day; expires_at: string }[]> {
  const { db, user } = await session();
  return db.select("share_links", { columns: "id,day,expires_at", eq: { user_id: user.id }, isNull: ["stopped_at"], gte: { expires_at: new Date().toISOString() }, order: [["created_at", "desc"]] });
}

export async function stopShareLinks() {
  const { db, user } = await session();
  await db.update("share_links", { stopped_at: new Date().toISOString() }, { eq: { user_id: user.id }, isNull: ["stopped_at"] });
}

export interface SharedDay extends DayView {
  name: string;
  proteinGoal: number | null;
  zone: string;
  expiresAt: string;
}

/** For the trainer's page. No sign-in: the long random code is the key to exactly one day. */
export async function getSharedDay(code: string): Promise<SharedDay | null> {
  if (!/^[A-Za-z0-9_-]{32}$/.test(code)) return null;
  const backend = await getBackend();
  const db = backend.serverDb();
  const [link] = await db.select<ShareLink & { user_id: string; day: Day }>("share_links", { columns: "user_id,day,expires_at,stopped_at", eq: { code_hash: hashCode(code) } });
  if (!linkIsOpen(link, new Date())) return null;
  const [profile] = await db.select<Profile>("profiles", { columns: "name,protein_goal,time_zone", eq: { id: link.user_id } });
  if (!profile) return null;
  const zone = safeTimeZone(profile.time_zone);
  const files = backend.serverFiles();
  const day = await loadDay(db, link.user_id, link.day, zone, (path) =>
    path.startsWith(`${link.user_id}/`) ? files.link("meal-photos", path, 10 * 60) : Promise.resolve(null));
  return { ...day, name: profile.name, proteinGoal: profile.protein_goal, zone, expiresAt: link.expires_at };
}

// ---------- Supplements ----------

export async function listSupplements(day: Day): Promise<Supplement[]> {
  const { db, user } = await session();
  const [list, logs] = await Promise.all([
    db.select<Omit<Supplement, "taken">>("supplements", { columns: "id,name,at_time", eq: { user_id: user.id }, order: [["at_time", "asc"], ["name", "asc"]] }),
    db.select<{ supplement_id: string }>("supplement_logs", { columns: "supplement_id", eq: { user_id: user.id, day }, order: [["supplement_id", "asc"]] }),
  ]);
  return list.map((s) => ({ ...s, taken: logs.some((l) => l.supplement_id === s.id) }));
}

export async function addSupplement(name: string, time: string) {
  const { db, user } = await session();
  await db.insert("supplements", [{ user_id: user.id, name, at_time: time }]);
}

export async function removeSupplement(id: string) {
  const { db, user } = await session();
  await db.remove("supplements", { eq: { id, user_id: user.id } });
}

export async function tickSupplement(id: string, taken: boolean) {
  const { db, user } = await session();
  const { day } = await today();
  await db.remove("supplement_logs", { eq: { supplement_id: id, day, user_id: user.id } });
  if (taken) await db.insert("supplement_logs", [{ supplement_id: id, user_id: user.id, day }]);
}

// ---------- Friend group ----------

export interface Group { id: string; name: string; code: string }
export interface GroupEvent { id: string; member_name: string; routine_title: string; happened_at: string }

export async function myGroup(): Promise<Group | null> {
  const { db } = await session();
  return (await db.select<Group>("groups", { columns: "id,name,code" }))[0] ?? null;
}

export async function groupEvents(limit = 5): Promise<GroupEvent[]> {
  const { db } = await session();
  return db.select("group_events", { columns: "id,member_name,routine_title,happened_at", order: [["happened_at", "desc"], ["id", "asc"]], limit });
}

export interface Friend { name: string; me: boolean; streak: WeekStreak }

/** Everyone in my group with this week's workouts and weekly streak. The database gives only names and times. */
export async function groupBoard(): Promise<Friend[]> {
  const { db } = await session();
  const { day, zone } = await today();
  const rows = await db.rpc<{ name: string; me: boolean; times: string[] }[]>("group_board");
  return rows.map((r) => ({ name: r.name, me: r.me, streak: weekStreak(r.times, day, zone) }))
    .sort((a, b) => b.streak.thisWeek - a.streak.thisWeek || b.streak.weeks - a.streak.weeks);
}

export async function createGroup(name: string): Promise<Group> {
  return (await session()).db.rpc("create_group", { p_name: name });
}
export async function joinGroup(code: string): Promise<Group> {
  return (await session()).db.rpc("join_group", { p_code: code });
}
export async function leaveGroup() {
  await (await session()).db.rpc("leave_group");
}

// ---------- AI limits ----------

const limit = (name: string, fallback: number) => {
  const n = Number(process.env[name]);
  return process.env[name] && Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
};

export async function claimAiCall(user: User, kind: string): Promise<{ id: string } | { blocked: "user" | "app" }> {
  const db = (await getBackend()).serverDb();
  return db.rpc("claim_ai_call", {
    p_user: user.id, p_kind: kind,
    p_since: dayRange(dayOf(new Date(), APP.defaultTimeZone), APP.defaultTimeZone).from,
    p_user_limit: user.isSample ? limit("AI_DAILY_LIMIT_SAMPLE", 20) : limit("AI_DAILY_LIMIT_USER", 60),
    p_app_limit: limit("AI_DAILY_LIMIT_APP", 1500),
  });
}

export async function finishAiCall(id: string, ok: boolean) {
  await (await getBackend()).serverDb().rpc("finish_ai_call", { p_id: id, p_ok: ok });
}

// ---------- Export and delete ----------

export async function exportEverything() {
  const { db, user } = await session();
  const table = (name: string, order: [string, "asc"][]) => db.select(name, { eq: { user_id: user.id }, order });
  const [profile, exercises, routines, routine_exercises, workouts, workout_sets, meals, meal_items, food_memory, supplements, supplement_logs] = await Promise.all([
    getProfile(),
    db.select("exercises", { eq: { owner: user.id }, order: [["id", "asc"]] }),
    table("routines", [["id", "asc"]]),
    table("routine_exercises", [["routine_id", "asc"], ["position", "asc"]]),
    table("workouts", [["finished_at", "asc"], ["id", "asc"]]),
    table("workout_sets", [["id", "asc"]]),
    table("meals", [["eaten_at", "asc"], ["id", "asc"]]),
    table("meal_items", [["id", "asc"]]),
    table("food_memory", [["food_key", "asc"], ["unit", "asc"]]),
    table("supplements", [["id", "asc"]]),
    table("supplement_logs", [["supplement_id", "asc"], ["day", "asc"]]),
  ]);
  return {
    app: APP.name, exported_at: new Date().toISOString(), email: user.email,
    profile, exercises, routines, routine_exercises, workouts, workout_sets, meals, meal_items, food_memory, supplements, supplement_logs,
  };
}

export async function deleteEverything() {
  const { user, backend } = await session();
  const files = await backend.files(user);
  for (const bucket of ["meal-photos", "summary-audio"] as const) await files.remove(bucket, await files.list(bucket, user.id));
  await backend.auth.deleteAccount(user.id); // removes every row that belongs to this account
  await backend.auth.signOut().catch(() => {});
}

/** Fast path used only to fill a new sample account. */
export async function insertRows(table: string, rows: Record<string, unknown>[]) {
  const { db } = await session();
  await db.insert(table, rows);
}
