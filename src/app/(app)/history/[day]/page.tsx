import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MealList, WorkoutList } from "@/components/app/day-parts";
import { DeleteWorkout } from "@/components/app/delete-workout";
import { SendToTrainer } from "@/components/app/send-to-trainer";
import { TopBar } from "@/components/app/top-bar";
import { getDay, getProfile, requireUser, today } from "@/lib/data";
import { totals } from "@/lib/logic/food";
import { addDays, dayName, isDay, shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Day" };

export default async function DayPage({ params }: { params: Promise<{ day: string }> }) {
  await requireUser();
  const { day } = await params;
  const [now, profile] = await Promise.all([today(), getProfile()]);
  if (!isDay(day) || day > now.day) notFound();
  const view = await getDay(day);
  const sum = totals(view.meals.flatMap((m) => m.items));
  const empty = !view.meals.length && !view.workouts.length;
  const name = dayName(day, now.day);
  return (
    <>
      <TopBar title={name} note={name === shortDay(day) ? undefined : shortDay(day)} back={`/history?month=${day.slice(0, 7)}`} />
      <section className="mat mt-gap">
        <h2 className="text-title">Meals</h2>
        {view.meals.length ? (
          <>
            <p className="text-iron-soft">About {Math.round(sum.protein)} g protein, {sum.calories.toLocaleString("en-IN")} calories</p>
            <MealList view={view} zone={now.zone} edit />
          </>
        ) : <p className="mt-1 text-iron-soft">No meals logged on this day.</p>}
      </section>
      <section className="mat mt-gap">
        <h2 className="text-title">Workout</h2>
        {view.workouts.length ? <WorkoutList view={view} zone={now.zone} actions={(id) => <DeleteWorkout id={id} />} /> : <p className="mt-1 text-iron-soft">No workout logged on this day.</p>}
      </section>
      {!empty && <section className="mat mt-gap"><SendToTrainer day={day} trainer={profile.trainer_name} empty={false} /></section>}
      <nav aria-label="Other days" className="mat mt-gap flex justify-between font-semibold underline underline-offset-4">
        <Link className="flex min-h-tap items-center" href={`/history/${addDays(day, -1)}`}>Day before</Link>
        {day < now.day && <Link className="flex min-h-tap items-center" href={`/history/${addDays(day, 1)}`}>Day after</Link>}
      </nav>
    </>
  );
}
