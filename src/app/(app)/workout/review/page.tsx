import type { Metadata } from "next";
import { ReviewScreen } from "@/components/workout/review-screen";
import { listExercises, listRoutines, requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Check your workout" };

export default async function ReviewPage() {
  const user = await requireUser();
  const [exercises, routines] = await Promise.all([listExercises(), listRoutines()]);
  return <ReviewScreen userId={user.id} exercises={exercises} routines={routines} />;
}
