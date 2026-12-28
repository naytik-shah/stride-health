import type { Metadata } from "next";
import { TopBar } from "@/components/app/top-bar";
import { MealForm } from "@/components/food/meal-form";
import { requireUser, today } from "@/lib/data";
import { mealKindAt } from "@/lib/logic/food";

export const metadata: Metadata = { title: "Log a meal" };

export default async function FoodPage() {
  const user = await requireUser();
  const { clock } = await today();
  return (
    <>
      <TopBar title="Log a meal" colour="food" />
      <MealForm userId={user.id} kindNow={mealKindAt(clock)} />
    </>
  );
}
