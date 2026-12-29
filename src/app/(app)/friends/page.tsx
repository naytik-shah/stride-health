import type { Metadata } from "next";
import { GroupNews } from "@/components/app/group-news";
import { GroupSettings } from "@/components/app/group-settings";
import { TopBar } from "@/components/app/top-bar";
import { groupEvents, myGroup, requireUser, today } from "@/lib/data";

export const metadata: Metadata = { title: "Friends" };

export default async function FriendsPage() {
  await requireUser();
  const [group, now] = await Promise.all([myGroup(), today()]);
  const news = group ? await groupEvents(15) : [];
  return (
    <>
      <TopBar title="Friends" />
      {group && <GroupNews name={group.name} news={news} zone={now.zone} day={now.day} />}
      <section className="mat mt-2">
        <h2 className="text-title">{group ? "Invite friends" : "Train with friends"}</h2>
        <GroupSettings group={group} />
      </section>
    </>
  );
}
