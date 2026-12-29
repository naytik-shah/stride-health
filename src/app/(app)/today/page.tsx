import type { Metadata } from "next";
import { ChevronRightIcon, MicIcon, UsersIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";
import { GroupNews } from "@/components/app/group-news";
import { ListenToday } from "@/components/app/listen-today";
import { MealList, WorkoutList } from "@/components/app/day-parts";
import { StreakLine } from "@/components/app/progress";
import { SendToTrainer } from "@/components/app/send-to-trainer";
import { SupplementTicks } from "@/components/app/supplements";
import { TopBar } from "@/components/app/top-bar";
import { getDay, getProfile, getStreak, groupEvents, listSupplements, myGroup, requireUser, today, type Profile } from "@/lib/data";
import { numbersLine, proteinLeft, totals, type Totals } from "@/lib/logic/food";
import { shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Home" };

export default async function TodayPage() {
  await requireUser();
  const [profile, now] = await Promise.all([getProfile(), today()]);
  const [view, supplements, group, streak] = await Promise.all([getDay(now.day), profile.supplements_on ? listSupplements(now.day) : [], myGroup(), getStreak()]);
  const news = group ? await groupEvents() : [];
  const empty = !view.meals.length && !view.workouts.length;
  const uncounted = view.meals.filter((m) => !m.items.some((i) => i.protein_g !== null)).length;
  return (
    <>
      <TopBar title="Home" note={shortDay(now.day)} />
      <Link href="/workout" className="block bg-lift p-edge py-5 text-on-colour active:opacity-90">
        <span className="flex items-center gap-3 text-title font-bold"><MicIcon aria-hidden className="size-8 shrink-0" />Speak your sets</span>
        <span className="mt-1 block">Say “Teen set leg press, 15 reps, 40 kilo”. Your friends see that you trained.</span>
      </Link>
      <StreakLine streak={streak} />
      {group ? <GroupNews name={group.name} news={news} zone={now.zone} day={now.day} more /> : (
        <Link href="/friends" className="mat flex min-h-tap items-center gap-3 active:bg-floor">
          <UsersIcon aria-hidden className="size-7 shrink-0" />
          <span className="flex-1"><b className="block">Compete with friends</b><span className="text-iron-soft">Start a group or join one with a code.</span></span>
          <ChevronRightIcon aria-hidden className="size-5 text-iron-soft" />
        </Link>
      )}
      <Protein profile={profile} eaten={totals(view.meals.flatMap((m) => m.items))} uncounted={uncounted} />

      <Link href="/food" className="flex min-h-14 items-center gap-3 bg-food px-edge text-title font-bold text-on-colour active:opacity-90"><UtensilsIcon aria-hidden className="size-7" />Log a meal</Link>

      {supplements.length > 0 && <SupplementTicks list={supplements} clock={now.clock} />}
      <section className="mat">
        <h2 className="text-title">Meals</h2>
        {view.meals.length ? <MealList view={view} zone={now.zone} edit /> : <p className="mt-1 text-iron-soft">Nothing yet. Log a meal by speaking, typing or taking a photo.</p>}
      </section>
      <section className="mat mt-gap">
        <h2 className="text-title">Workout</h2>
        {view.workouts.length ? <WorkoutList view={view} zone={now.zone} /> : <p className="mt-1 text-iron-soft">Nothing yet. Your sets show here after you complete a session.</p>}
      </section>
      <section className="mat mt-gap">
        <SendToTrainer day={now.day} trainer={profile.trainer_name} empty={empty} />
        {!empty && <ListenToday />}
      </section>
    </>
  );
}

function Protein({ profile, eaten, uncounted }: { profile: Profile; eaten: Totals; uncounted: number }) {
  const goal = profile.protein_goal;
  const result = proteinLeft(goal, eaten.protein);
  const had = Math.round(eaten.protein);
  const big = result ? (result.left > 0 ? result.left : had) : had;
  return (
    <section className="mat mt-gap pt-2 pb-5" aria-label="Protein today">
      <p className="flex items-end gap-3">
        <span className="plate-number -ml-1 pt-3 text-giant">{big}</span>
        <span className="pb-0.5 text-title font-bold">g protein<br />{result ? (result.left > 0 ? "left today" : "eaten, goal reached") : "eaten today"}</span>
      </p>
      {goal ? (
        <>
          <div role="progressbar" aria-label="Protein eaten" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(had, goal)} className="mt-5 h-4 overflow-hidden rounded-full bg-floor">
            <div className="h-full bg-food" style={{ width: `${Math.min(100, (had / goal) * 100)}%` }} />
          </div>
          <p className="mt-2">About {had} g eaten, goal {goal} g</p>
        </>
      ) : (
        <p className="mt-4"><Link href="/settings" className="font-semibold underline underline-offset-4">Set a protein goal</Link> to see how much is left.</p>
      )}
      {eaten.calories > 0 && <p className="font-semibold">Today: {numbersLine(eaten)}</p>}
      {profile.calorie_goal ? (
        <p className="text-iron-soft">About {eaten.calories.toLocaleString("en-IN")} calories eaten, goal {profile.calorie_goal.toLocaleString("en-IN")}{eaten.calories < profile.calorie_goal ? `, ${(profile.calorie_goal - eaten.calories).toLocaleString("en-IN")} left` : ""}</p>
      ) : null}
      {uncounted > 0 && <p className="text-iron-soft">{uncounted} {uncounted === 1 ? "meal is" : "meals are"} not counted yet.</p>}
    </section>
  );
}
