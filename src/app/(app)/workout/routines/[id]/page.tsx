import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TopBar } from "@/components/app/top-bar";
import { RoutineEditor } from "@/components/workout/routine-editor";
import { listExercises, listRoutines, requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Edit routine" };

export default async function EditRoutine({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  const [exercises, routines] = await Promise.all([listExercises(), listRoutines()]);
  const routine = routines.find((r) => r.id === id);
  if (!routine) notFound();
  return <><TopBar title="Edit routine" colour="lift" back="/workout" /><RoutineEditor routine={routine} exercises={exercises} /></>;
}
