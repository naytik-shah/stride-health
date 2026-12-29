import type { Friend } from "@/lib/data";
import { WEEK_GOAL } from "@/lib/logic/progress";
import { cn } from "@/lib/utils";

/** Who trained most this week. Only names and counts. */
export function GroupBoard({ name, friends }: { name: string; friends: Friend[] }) {
  return (
    <section className="mat mt-gap" aria-label="This week in your group">
      <h2 className="text-title break-words">{name}</h2>
      <p className="text-iron-soft">Workouts this week. A streak is {WEEK_GOAL} workouts a week, week after week.</p>
      <ol className="mt-1 divide-y">
        {friends.map((f, i) => (
          <li key={i} className={cn("flex items-center gap-3 py-2.5", f.me && "font-semibold")}>
            <span className="min-w-0 flex-1 break-words"><b className="block">{f.name}{f.me ? " (you)" : ""}</b>
              <span className="text-small font-normal text-iron-soft">{f.streak.weeks ? `${f.streak.weeks}-week streak` : "No streak yet"}</span></span>
            <span className="plate-number shrink-0 text-number" aria-label={`${f.streak.thisWeek} ${f.streak.thisWeek === 1 ? "workout" : "workouts"} this week`}>{f.streak.thisWeek}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
