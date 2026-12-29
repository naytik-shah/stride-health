import type { Metadata } from "next";
import { WorkoutScreen } from "@/components/workout/workout-screen";
import { lastSets, listExercises, listRoutines, requireUser, today, weightIdeas } from "@/lib/data";

export const metadata: Metadata = { title: "Workout" };

export default async function WorkoutPage() {
  const user = await requireUser();
  const [exercises, routines, last, now, ideas] = await Promise.all([listExercises(), listRoutines(), lastSets(), today(), weightIdeas()]);
  return <WorkoutScreen userId={user.id} zone={now.zone} today={now.day} exercises={exercises} routines={routines} last={last} ideas={ideas} />;
}
