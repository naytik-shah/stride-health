// SAMPLE ACCOUNT. To remove the feature: delete this folder, components/app/sample-link.tsx,
// and the <SampleLink /> line in app/welcome/page.tsx.
import { APP } from "@/config/app";
import { auth, currentUser, insertRows, updateProfile } from "@/lib/data";
import { dayOf } from "@/lib/logic/time";
import { sampleRows } from "./data";

export async function POST(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return Response.json({ message: "This request was refused." }, { status: 403 });
  try {
    if (await currentUser()) return Response.json({ ok: true });
    const door = await auth();
    const result = await door.startSample();
    if (!result.ok) return Response.json({ message: result.message }, { status: 503 });
    try {
      const now = new Date();
      const rows = sampleRows(dayOf(now, APP.defaultTimeZone), APP.defaultTimeZone, now);
      await updateProfile({ name: "Sample", trainer_name: "Coach", protein_goal: 120, calorie_goal: 2200, setup_done: true });
      await insertRows("routines", rows.routines);
      await insertRows("routine_exercises", rows.routine_exercises);
      await insertRows("meals", rows.meals);
      await insertRows("meal_items", rows.meal_items);
      await insertRows("workouts", rows.workouts);
      await insertRows("workout_sets", rows.workout_sets);
    } catch (error) {
      await door.signOut().catch(() => {});
      throw error;
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("Sample account failed:", error instanceof Error ? error.message.slice(0, 200) : "unknown");
    return Response.json({ message: "The sample could not be prepared. Try again, or create your own account." }, { status: 500 });
  }
}
