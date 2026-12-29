/* eslint-disable @next/next/no-img-element -- photos are private, short-lived links */
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { DayView } from "@/lib/data";
import { foodTitle, isCounted, itemNumbers, MEAL_LABEL, numbersLine, totals, type Meal } from "@/lib/logic/food";
import { clockOf, friendlyClock } from "@/lib/logic/time";
import { describeSets } from "@/lib/logic/workout";

/** Meals of one day. With `edit`, each meal opens its edit screen. Used by Today, History and the trainer's page. */
export function MealList({ view, zone, edit = false, bigPhotos = false }: { view: DayView; zone: string; edit?: boolean; bigPhotos?: boolean }) {
  const words = (m: Meal) => m.note ? `“${m.note}”` : view.photos[m.id] ? "Photo only" : "No foods added";
  return (
    <ul className="divide-y">
      {view.meals.map((m) => {
        const photo = view.photos[m.id];
        const body = (
          <>
            {photo && !bigPhotos && <img src={photo} alt="" className="size-16 shrink-0 rounded-corner object-cover" />}
            <span className="min-w-0 flex-1">
              <span className="block"><b>{MEAL_LABEL[m.kind]}</b> <span className="text-small text-iron-soft">{friendlyClock(clockOf(m.eaten_at, zone))}</span></span>
              {m.items.length ? m.items.map((i, n) => (
                <span key={n} className="mt-1 block break-words"><b className="block text-title">{foodTitle(i)}</b><span className="block text-iron-soft">{itemNumbers(i)}</span></span>
              )) : <span className="block break-words">{words(m)}</span>}
              {m.items.length > 1 && isCounted(m) && <span className="mt-1 block font-semibold">Total: {numbersLine(totals(m.items))}</span>}
              {photo && bigPhotos && <img src={photo} alt={`${MEAL_LABEL[m.kind]} photo`} className="mt-2 max-h-[80dvh] w-full rounded-corner bg-floor object-contain" />}
            </span>
            {!isCounted(m) && <span className="shrink-0 rounded bg-flag-wash px-1.5 text-small font-semibold">not counted yet</span>}
            {edit && <ChevronRightIcon aria-hidden className="size-5 shrink-0 text-iron-soft" />}
          </>
        );
        return (
          <li key={m.id}>
            {edit ? <Link href={`/food/${m.id}`} className="flex min-h-tap items-center gap-3 py-3">{body}</Link> : <div className="flex items-start gap-3 py-3">{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

export function WorkoutList({ view, zone, actions }: { view: DayView; zone: string; actions?: (id: string) => React.ReactNode }) {
  return (
    <div className="divide-y">
      {view.workouts.map((w) => (
        <div key={w.id} className="py-3 first:pt-1 last:pb-0">
          <p><b>{w.title}</b> <span className="text-small text-iron-soft">{friendlyClock(clockOf(w.finished_at, zone))}</span></p>
          <ul className="mt-1">
            {w.exercises.map((e, i) => (
              <li key={i} className="py-0.5"><span className="font-semibold">{e.name}</span><span className="block text-iron-soft">{describeSets(e.sets)}</span></li>
            ))}
          </ul>
          {actions?.(w.id)}
        </div>
      ))}
    </div>
  );
}
