import type { Friend } from "@/lib/data";

/** Who trained most this week. Only names and counts. */
export function GroupBoard({ name, friends }: { name: string; friends: Friend[] }) {
  return (
    <section className="mat" aria-label="This week in your group">
      <h2 className="text-title break-words">{name}</h2>
      <p className="text-iron-soft">Workouts this week</p>
      <ol className="mt-1 divide-y">
        {friends.map((f, i) => (
          <li key={i} className="flex min-h-14 items-center gap-3 py-2">
            <b className="min-w-0 flex-1 break-words">{f.name}{f.me ? " (you)" : ""}</b>
            <span className="plate-number shrink-0 text-number" aria-label={`${f.streak.thisWeek} ${f.streak.thisWeek === 1 ? "workout" : "workouts"} this week`}>{f.streak.thisWeek}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
