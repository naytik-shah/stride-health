"use server";

import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import * as data from "@/lib/data";
import { NotSetUp } from "@/lib/data/backend";
import { saveMealSchema } from "@/lib/logic/food";
import { whatsappMessage } from "@/lib/logic/summary";
import { isDay, safeTimeZone } from "@/lib/logic/time";
import { saveWorkoutSchema, type Exercise } from "@/lib/logic/workout";

type Fail = { ok: false; message: string };
export type Result<T = object> = ({ ok: true } & T) | Fail;

const fail = (message: string): Fail => ({ ok: false, message });

/** Every action ends in a clear answer. Unexpected errors are logged by kind only. */
async function act<T extends object>(work: () => Promise<T | Fail | void>): Promise<Result<T>> {
  try {
    const out = await work();
    if (out && "ok" in out) return out as Fail;
    revalidatePath("/", "layout");
    return { ok: true, ...(out as T) };
  } catch (error) {
    unstable_rethrow(error);
    if (error instanceof data.SignedOut) return fail("You are signed out. Sign in again. What you wrote is still on this phone.");
    if (error instanceof NotSetUp) return fail("The app is not set up yet. See README.");
    console.error("Action failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return fail("That was not saved. Nothing is lost. Try again.");
  }
}

// ---------- Sign-in ----------

const credentials = z.object({
  email: z.string().trim().pipe(z.email("Check the email address. It should look like name@gmail.com.")),
  password: z.string().min(8, "Use at least 8 characters for the password.").max(72, "Use at most 72 characters for the password."),
});

export async function enter(mode: "create" | "sign-in", form: { email: string; password: string }): Promise<Fail> {
  const result = await act(async () => {
    const input = credentials.safeParse(form);
    if (!input.success) return fail(input.error.issues[0].message);
    const auth = await data.auth();
    const done = mode === "create" ? await auth.signUp(input.data.email, input.data.password) : await auth.signIn(input.data.email, input.data.password);
    if (!done.ok) return fail(done.message);
  });
  if (!result.ok) return result.message.startsWith("That was not saved") ? fail("Could not sign in just now. Check your internet and try again.") : result;
  redirect(mode === "create" ? "/setup" : "/today");
}

export async function signOut(to: "/welcome" | "/welcome?new=1" = "/welcome") {
  await (await data.auth()).signOut();
  redirect(to === "/welcome?new=1" ? to : "/welcome");
}

// ---------- Profile ----------

const wholeOrEmpty = (max: number, message: string) => z.number(message).int(message).min(1, message).max(max, message).nullable();
const profileInput = z.object({
  name: z.string().trim().max(60, "Use a shorter name."),
  trainer_name: z.string().trim().max(60, "Use a shorter trainer name."),
  protein_goal: wholeOrEmpty(500, "Protein goal should be between 1 and 500 grams."),
  calorie_goal: wholeOrEmpty(10000, "Calorie goal should be between 1 and 10,000."),
});

export async function saveProfile(form: z.input<typeof profileInput>): Promise<Result> {
  return act(async () => {
    const input = profileInput.safeParse(form);
    if (!input.success) return fail(input.error.issues[0].message);
    await data.updateProfile(input.data);
  });
}

export async function finishSetup(form: z.input<typeof profileInput> | null, phoneZone: string): Promise<Fail> {
  const result = await act(async () => {
    const input = profileInput.safeParse(form ?? { name: "", trainer_name: "", protein_goal: null, calorie_goal: null });
    if (!input.success) return fail(input.error.issues[0].message);
    await data.updateProfile({ ...input.data, time_zone: safeTimeZone(phoneZone), setup_done: true });
  });
  if (!result.ok) return result;
  redirect("/today");
}

// ---------- Exercises and routines ----------

export async function addExercise(form: { name: string; body_part: string; bodyweight: boolean }): Promise<Result<{ exercise: Exercise }>> {
  return act(async () => {
    const input = z.object({ name: z.string().trim().min(1).max(60), body_part: z.string().max(30), bodyweight: z.boolean() }).safeParse(form);
    if (!input.success) return fail("Give the exercise a name, up to 60 letters.");
    return { exercise: await data.addExercise(input.data) };
  });
}

export async function saveRoutine(form: data.Routine): Promise<Result> {
  return act(async () => {
    const input = z.object({ id: z.uuid(), name: z.string().trim().min(1).max(60), exerciseIds: z.array(z.string().max(80)).min(1).max(50) }).safeParse(form);
    if (!input.success) return fail(form.name.trim() ? "Add at least one exercise." : "Give the routine a name, like Leg day.");
    await data.saveRoutine(input.data);
  });
}

export async function deleteRoutine(id: string): Promise<Result> {
  return act(() => data.deleteRoutine(z.uuid().parse(id)));
}

// ---------- Workouts ----------

export async function saveWorkout(form: unknown, updateRoutine: data.Routine | null): Promise<Result<{ bests: string[] }>> {
  return act(async () => {
    const input = saveWorkoutSchema.safeParse(form);
    if (!input.success) return fail("Some reps or weights are missing. Fill the yellow boxes.");
    await data.saveWorkout(input.data);
    if (updateRoutine) await data.saveRoutine({ ...updateRoutine, exerciseIds: [...new Set(input.data.sets.map((s) => s.exercise_id))] });
    // The workout is already safe. A problem here must not look like a failed save.
    return { bests: await data.bestsIn(input.data).catch(() => []) };
  });
}

export async function deleteWorkout(id: string): Promise<Result> {
  return act(() => data.deleteWorkout(z.uuid().parse(id)));
}

// ---------- Meals ----------

export async function saveMeal(form: unknown): Promise<Result> {
  return act(async () => {
    const input = saveMealSchema.safeParse(form);
    if (!input.success) return fail("One of the foods has a value that is too large or missing. Check the list.");
    const m = input.data;
    if (!m.items.length && !m.photo_path && !m.note.trim()) return fail("Add a photo or at least one food.");
    await data.saveMeal(m);
  });
}

export async function deleteMeal(id: string): Promise<Result> {
  return act(() => data.deleteMeal(z.uuid().parse(id)));
}

// ---------- Trainer ----------

export async function makeTrainerMessage(day: string): Promise<Result<{ message: string }>> {
  return act(async () => {
    if (!isDay(day)) return fail("Choose a day first.");
    const [profile, view] = await Promise.all([data.getProfile(), data.getDay(day)]);
    if (!view.meals.length && !view.workouts.length) return fail("Nothing is logged for this day yet. Log a set or a meal first.");
    const code = await data.createShareCode(day);
    const h = await headers();
    const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
    const scheme = h.get("x-forwarded-proto")?.split(",")[0] ?? (/^(localhost|127\.|192\.168\.|10\.)/.test(host) ? "http" : "https");
    return { message: whatsappMessage({ name: profile.name, proteinGoal: profile.protein_goal }, view, `${scheme}://${host}/d/${code}`) };
  });
}

export async function stopShareLinks(): Promise<Result> {
  return act(() => data.stopShareLinks());
}

// ---------- Supplements ----------

export async function setSupplementsOn(on: boolean): Promise<Result> {
  return act(async () => { await data.updateProfile({ supplements_on: on === true }); });
}

export async function addSupplement(form: { name: string; time: string }): Promise<Result> {
  return act(async () => {
    const input = z.object({ name: z.string().trim().min(1).max(60), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/) }).safeParse(form);
    if (!input.success) return fail("Give it a name and a time.");
    if ((await data.listSupplements((await data.today()).day)).length >= 20) return fail("You can keep up to 20 supplements. Remove one first.");
    await data.addSupplement(input.data.name, input.data.time);
  });
}

export async function removeSupplement(id: string): Promise<Result> {
  return act(() => data.removeSupplement(z.uuid().parse(id)));
}

export async function tickSupplement(id: string, taken: boolean): Promise<Result> {
  return act(() => data.tickSupplement(z.uuid().parse(id), taken === true));
}

// ---------- Friend group ----------

export async function createGroup(name: string): Promise<Result> {
  return act(async () => {
    const input = z.string().trim().min(1).max(40).safeParse(name);
    if (!input.success) return fail("Give the group a name, up to 40 letters.");
    return groupStep(() => data.createGroup(input.data));
  });
}

export async function joinGroup(code: string): Promise<Result> {
  return act(async () => {
    const clean = String(code).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (clean.length !== 8) return fail("The code has 8 letters and numbers. Check it with your friend.");
    return groupStep(() => data.joinGroup(clean));
  });
}

export async function leaveGroup(): Promise<Result> {
  return act(() => data.leaveGroup());
}

async function groupStep(step: () => Promise<unknown>): Promise<Fail | void> {
  try {
    await step();
  } catch (error) {
    const reason = error instanceof Error ? error.message : "";
    if (reason.includes("group_not_found")) return fail("No group has this code. Check it with your friend.");
    if (reason.includes("already_in_group")) return fail("You are already in a group. Leave it first.");
    throw error;
  }
}

// ---------- Everything ----------

export async function deleteEverything(): Promise<Fail> {
  const result = await act(() => data.deleteEverything());
  if (!result.ok) return fail("Your data was not deleted. Try again.");
  redirect("/welcome");
}
