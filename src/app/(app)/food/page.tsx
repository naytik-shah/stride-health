import type { Metadata } from "next";
import { TopBar } from "@/components/app/top-bar";
import { MealForm } from "@/components/food/meal-form";
import { mealsToRepeat, requireUser, today } from "@/lib/data";
import { mealKindAt } from "@/lib/logic/food";
import { friendlyClock, shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Log a meal" };

export default async function FoodPage() {
  const user = await requireUser();
  const [{ day, clock }, repeat] = await Promise.all([today(), mealsToRepeat()]);
  return (
    <>
      <TopBar title="Log a meal" note={`${shortDay(day)}, ${friendlyClock(clock)}`} />
      <MealForm suggest={process.env.PHOTO_SUGGESTIONS === "on"} userId={user.id} kindNow={mealKindAt(clock)} repeat={repeat} />
    </>
  );
}
