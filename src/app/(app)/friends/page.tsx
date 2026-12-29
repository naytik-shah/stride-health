import type { Metadata } from "next";
import { GroupBoard } from "@/components/app/group-board";
import { GroupNews } from "@/components/app/group-news";
import { GroupSettings } from "@/components/app/group-settings";
import { TopBar } from "@/components/app/top-bar";
import { groupBoard, groupEvents, myGroup, requireUser, today } from "@/lib/data";

export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage() {
  await requireUser();
  const [group, now] = await Promise.all([myGroup(), today()]);
  const [news, friends] = group ? await Promise.all([groupEvents(15), groupBoard()]) : [[], []];
  return (
    <>
      <TopBar title="Friends" />
      {group && <GroupBoard name={group.name} friends={friends} />}
      {group && <GroupNews name="Latest workouts" news={news} zone={now.zone} day={now.day} />}
      <section className="mat mt-gap">
        <h2 className="text-title">{group ? "Invite friends" : "Train with friends"}</h2>
        <GroupSettings group={group} />
      </section>
    </>
  );
}
