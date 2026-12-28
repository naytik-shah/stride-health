import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { TopBar } from "@/components/app/top-bar";
import { MealForm } from "@/components/food/meal-form";
import { getMeal, getProfile, requireUser } from "@/lib/data";
import { clockOf, dayOf, friendlyClock, shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Edit meal" };

export default async function EditMeal({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const meal = z.uuid().safeParse(id).success ? await getMeal(id) : null;
  if (!meal) notFound();
  const { time_zone: zone } = await getProfile();
  const day = dayOf(meal.eaten_at, zone);
  const { photoUrl, ...rest } = meal;
  return (
    <>
      <TopBar title="Edit meal" colour="food" back={`/history/${day}`} note={`${shortDay(day)}, ${friendlyClock(clockOf(meal.eaten_at, zone))}`} />
      <MealForm suggest={process.env.PHOTO_SUGGESTIONS === "on"} key={meal.id} userId={user.id} kindNow={meal.kind} meal={rest} photoUrl={photoUrl} backTo={`/history/${day}`} />
    </>
  );
}
