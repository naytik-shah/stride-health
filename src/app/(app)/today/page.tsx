import type { Metadata } from "next";
import { ChevronRightIcon, DumbbellIcon, UsersIcon, UtensilsIcon } from "lucide-react";
import Link from "next/link";
import { GroupNews } from "@/components/app/group-news";
import { ListenToday } from "@/components/app/listen-today";
import { LoggedToday } from "@/components/app/logged-today";
import { ProteinCard } from "@/components/app/protein-card";
import { SendToTrainer } from "@/components/app/send-to-trainer";
import { SupplementTicks } from "@/components/app/supplements";
import { TopBar } from "@/components/app/top-bar";
import { getDay, getProfile, groupEvents, listSupplements, myGroup, requireUser, today } from "@/lib/data";
import { shortDay } from "@/lib/logic/time";

export const metadata: Metadata = { title: "Today" };

export default async function TodayPage() {
  await requireUser();
  const [profile, now] = await Promise.all([getProfile(), today()]);
  const [view, supplements, group] = await Promise.all([getDay(now.day), profile.supplements_on ? listSupplements(now.day) : [], myGroup()]);
  const news = group ? await groupEvents() : [];
  const empty = !view.meals.length && !view.workouts.length;
  const big = "flex h-26 flex-col items-center justify-center gap-2 rounded-corner-big text-title font-bold active:scale-[0.98]";
  return (
    <>
      <TopBar title="Today" note={shortDay(now.day)} />
      <ProteinCard profile={profile} meals={view.meals} />
      <div className="mx-edge mt-gap grid grid-cols-2 gap-gap">
        <Link href="/workout" className={`${big} bg-lift text-on-colour`}><DumbbellIcon aria-hidden className="size-7.5" />Log a set</Link>
        <Link href="/food" className={`${big} bg-food-wash text-iron`}><UtensilsIcon aria-hidden className="size-7.5" />Log a meal</Link>
      </div>
      {supplements.length > 0 && <SupplementTicks list={supplements} clock={now.clock} />}
      <LoggedToday view={view} />
      <section className="mx-edge mt-4">
        <SendToTrainer day={now.day} trainer={profile.trainer_name} empty={empty} />
        {!empty && <ListenToday />}
      </section>
      <div className="mt-7">
        {group ? <GroupNews name={group.name} news={news} zone={now.zone} day={now.day} more /> : (
          <Link href="/friends" className="mat mt-gap flex min-h-14 items-center gap-3 active:scale-[0.98]">
            <UsersIcon aria-hidden className="size-6 shrink-0" />
            <span className="flex-1"><b className="block">Compete with friends</b><span className="text-small text-iron-soft">Start a group or join one with a code.</span></span>
            <ChevronRightIcon aria-hidden className="size-6 text-iron-soft" />
          </Link>
        )}
      </div>
    </>
  );
}
