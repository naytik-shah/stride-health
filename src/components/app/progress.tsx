import { AwardIcon, CalendarCheckIcon, DumbbellIcon, FlameIcon, LockIcon, TrophyIcon, UtensilsIcon } from "lucide-react";
import { WEEK_GOAL, type Badge, type WeekStreak } from "@/lib/logic/progress";
import { cn } from "@/lib/utils";

/** This week's workouts and the streak. It never looks failed: a week that is running is only "so far". */
export function StreakLine({ streak }: { streak: WeekStreak }) {
  const { thisWeek, weeks } = streak;
  return (
    <section className="mat flex items-center gap-3" aria-label="Weekly streak">
      <FlameIcon aria-hidden className={cn("size-8 shrink-0", weeks ? "text-lift" : "text-iron-soft")} />
      <p className="flex-1">
        <b className="block">{weeks ? `${weeks}-week streak` : "Weekly streak"}</b>
        <span className="text-iron-soft">{thisWeek >= WEEK_GOAL ? `${thisWeek} workouts this week. Done.` : `${thisWeek} of ${WEEK_GOAL} workouts this week`}</span>
      </p>
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: WEEK_GOAL }, (_, i) => <span key={i} className={cn("h-7 w-2.5 rounded-full", i < thisWeek ? "bg-lift" : "bg-floor ring-1 ring-line ring-inset")} />)}
      </span>
    </section>
  );
}

const ICONS = [DumbbellIcon, CalendarCheckIcon, AwardIcon, FlameIcon, TrophyIcon, UtensilsIcon];

export function Badges({ list }: { list: Badge[] }) {
  return (
    <section className="mat mt-gap" aria-label="Badges">
      <h2 className="text-title">Badges</h2>
      <ul className="mt-1 divide-y">
        {list.map((b, i) => {
          const Icon = b.earned ? ICONS[i] : LockIcon;
          return (
            <li key={b.name} className="flex items-center gap-3 py-2.5">
              <span className={cn("grid size-12 shrink-0 place-items-center rounded-full", b.earned ? "bg-lift text-on-colour" : "bg-floor text-iron-soft")}><Icon aria-hidden className="size-6" /></span>
              <p><b className="block">{b.name}</b><span className="text-small text-iron-soft">{b.earned ? "Earned" : b.how}</span></p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
