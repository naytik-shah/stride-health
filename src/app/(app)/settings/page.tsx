import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions";
import { DeleteEverything, ProfileForm, StopLinks } from "@/components/app/settings-forms";
import { SupplementSettings } from "@/components/app/supplements";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { getProfile, listSupplements, myGroup, openShareLinks, requireUser, today } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, links, group, supplements] = await Promise.all([getProfile(), openShareLinks(), myGroup(), today().then(({ day }) => listSupplements(day))]);
  return (
    <>
      <TopBar title="Settings" back="/today" settings={false} note={user.email ?? "Sample account"} />
      <section className="mat mt-gap">
        <h2 className="mb-3 text-title">You and your goals</h2>
        <ProfileForm start={{ name: profile.name, trainer_name: profile.trainer_name, protein_goal: profile.protein_goal, calorie_goal: profile.calorie_goal }} />
      </section>
      <section className="mat mt-gap">
        <h2 className="text-title">Trainer links</h2>
        <StopLinks count={links.length} />
      </section>
      <section className="mat mt-gap">
        <h2 className="text-title">Friend group</h2>
        <p className="mt-1 text-iron-soft">{group ? `You are in ${group.name}.` : "You are not in a group yet."}</p>
        <Link href="/friends" className="flex min-h-tap items-center font-semibold underline underline-offset-4">Open Friends</Link>
      </section>
      <section className="mat mt-gap">
        <SupplementSettings on={profile.supplements_on} list={supplements} />
      </section>
      <section className="mat mt-gap space-y-3">
        <h2 className="text-title">Your data</h2>
        <Button asChild variant="line" wide><a href="/api/export" download>Download my data</a></Button>
        <form action={signOut.bind(null, "/welcome")}><Button type="submit" variant="line" wide>Sign out</Button></form>
        <DeleteEverything />
      </section>
    </>
  );
}
