import type { Metadata } from "next";
import { TopBar } from "@/components/app/top-bar";
import { RoutineEditor } from "@/components/workout/routine-editor";
import { listExercises, requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "New routine" };

export default async function NewRoutine() {
  await requireUser();
  return <><TopBar title="New routine" colour="lift" back="/workout" /><RoutineEditor routine={null} exercises={await listExercises()} /></>;
}
