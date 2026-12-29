import type { Metadata } from "next";
import { MealList, WorkoutList } from "@/components/app/day-parts";
import { Logo } from "@/components/app/logo";
import { APP } from "@/config/app";
import { getSharedDay } from "@/lib/data";
import { totals } from "@/lib/logic/food";
import { dayOf, shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Shared day", robots: { index: false, follow: false, nocache: true }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

// The trainer's page: one day, read-only, no sign-in. Never shows an email, other days or a group.
export default async function SharedDayPage({ params }: { params: Promise<{ code: string }> }) {
  const shared = await getSharedDay((await params).code);
  if (!shared)
    return (
      <main className="mx-auto flex min-h-dvh max-w-page flex-col justify-center gap-2 p-5">
        <Logo className="mb-4" />
        <h1 className="wide-title text-head">This link is closed</h1>
        <p>Links work for {APP.shareLinkDays} days and can be stopped at any time. Ask for a new one.</p>
      </main>
    );
  const sum = totals(shared.meals.flatMap((m) => m.items));
  return (
    <main className="mx-auto min-h-dvh max-w-page pb-8">
      <header>
        <Logo className="px-5 pt-5" />
        <h1 className="wide-title px-5 pt-5 pb-4 text-head break-words">{[shared.name, shortDay(shared.day)].filter(Boolean).join(", ")}</h1>
        {shared.meals.length > 0 && (
          <div className="deep-card">
            <p className="flex items-end gap-3">
              <span className="plate-number pt-2 text-[4.75rem] leading-[0.74]">{Math.round(sum.protein)}</span>
              <span className="-mb-1 font-bold">g protein{shared.proteinGoal ? <><br />of {shared.proteinGoal} g</> : ""}</span>
            </p>
            <p className="mt-5 border-t border-deep-line pt-3.5 text-deep-soft"><b className="text-on-colour">{Math.round(sum.calories).toLocaleString("en-IN")}</b> calories. All are estimates.</p>
          </div>
        )}
      </header>
      <section className="mat mt-gap">
        <h2 className="text-title">Workout</h2>
        {shared.workouts.length ? <WorkoutList view={shared} zone={shared.zone} /> : <p className="mt-1 text-iron-soft">No workout logged on this day.</p>}
      </section>
      <section className="mat mt-gap">
        <h2 className="text-title">Meals</h2>
        {shared.meals.length ? <MealList view={shared} zone={shared.zone} bigPhotos /> : <p className="mt-1 text-iron-soft">No meals logged on this day.</p>}
      </section>
      <p className="px-5 pt-4 text-small text-iron-soft">Shared from {APP.name}. This link closes on {shortDay(dayOf(shared.expiresAt, shared.zone))}.</p>
    </main>
  );
}
