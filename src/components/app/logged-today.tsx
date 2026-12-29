import Link from "next/link";
import type { DayView } from "@/lib/data";
import { describeItem, isCounted, MEAL_LABEL, totals, type Meal } from "@/lib/logic/food";
import { describeSets } from "@/lib/logic/workout";

const row = "flex min-h-14 items-center justify-between gap-4 py-4";
const number = "block text-title font-bold";
const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Meals and workouts of today in one list, straight on the page. A meal opens its edit screen. */
export function LoggedToday({ view }: { view: DayView }) {
  const words = (m: Meal) => m.items.length ? m.items.map(describeItem).join(", ") : m.note ? `“${m.note}”` : view.photos[m.id] ? "Photo only" : "No foods added";
  const empty = !view.meals.length && !view.workouts.length;
  return (
    <section className="mt-7 px-5">
      <h2 className="text-title">Logged today</h2>
      <ul className="mt-1 divide-y">
        {view.meals.map((m) => (
          <li key={m.id}>
            <Link href={`/food/${m.id}`} className={row}>
              <span className="min-w-0"><b className="block">{MEAL_LABEL[m.kind]}</b><span className="block break-words text-iron-soft">{words(m)}</span></span>
              {isCounted(m) ? <span className="shrink-0 text-right"><span className={number}>{Math.round(totals(m.items).protein)} g</span><span className="text-small text-iron-soft">protein</span></span>
                : <span className="shrink-0 rounded-corner-plate bg-flag-wash px-2 py-0.5 text-small font-bold">not counted yet</span>}
            </Link>
          </li>
        ))}
        {empty && <li className="py-4 text-iron-soft">Nothing yet. Log a meal by speaking, typing or taking a photo.</li>}
        {view.workouts.map((w) => (
          <li key={w.id} className={row}>
            <div className="min-w-0"><b className="block break-words">{w.title}</b>{w.exercises.map((e, i) => <span key={i} className="block break-words text-iron-soft">{e.name}, {describeSets(e.sets)}</span>)}</div>
            <p className="shrink-0 text-right"><span className={number}>{count(w.exercises.reduce((n, e) => n + e.sets.length, 0), "set")}</span><span className="text-small text-iron-soft">{count(w.exercises.length, "exercise")}</span></p>
          </li>
        ))}
        {empty && <li className="py-4 text-iron-soft">Nothing yet. Your sets show here after you complete a session.</li>}
      </ul>
    </section>
  );
}
