import Link from "next/link";
import type { GroupEvent } from "@/lib/data";
import { clockOf, dayName, dayOf, friendlyClock } from "@/lib/logic/time";

/** Only a name, a workout name and a time. Weights, meals and photos are never part of this. */
export function GroupNews({ name, news, zone, day, more = false }: { name: string; news: GroupEvent[]; zone: string; day: string; more?: boolean }) {
  return (
    <section className="mat mt-gap">
      <h2 className="text-title break-words">{name}</h2>
      {news.length ? (
        <ul className="mt-1 divide-y">
          {news.map((e) => (
            <li key={e.id} className="py-3">
              <span className="block break-words"><b>{e.member_name}</b> finished {e.routine_title}</span>
              <span className="block text-small text-iron-soft">{dayName(dayOf(e.happened_at, zone), day)}, {friendlyClock(clockOf(e.happened_at, zone))}</span>
            </li>
          ))}
        </ul>
      ) : <p className="mt-1 text-iron-soft">No finished workouts yet. When someone in the group saves one, it shows here.</p>}
      {more && <Link href="/friends" className="mt-1 flex min-h-tap items-center font-bold underline underline-offset-4">See your friends</Link>}
    </section>
  );
}
