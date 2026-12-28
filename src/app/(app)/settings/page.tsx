import type { Metadata } from "next";
import { signOut } from "@/app/actions";
import { DeleteEverything, ProfileForm, StopLinks } from "@/components/app/settings-forms";
import { TopBar } from "@/components/app/top-bar";
import { Button } from "@/components/ui/button";
import { getProfile, openShareLinks, requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const [profile, links] = await Promise.all([getProfile(), openShareLinks()]);
  return (
    <>
      <TopBar title="Settings" back="/today" settings={false} note={user.email ?? "Sample account"} />
      <section className="mat mt-2">
        <h2 className="mb-3 text-title">You and your goals</h2>
        <ProfileForm start={{ name: profile.name, trainer_name: profile.trainer_name, protein_goal: profile.protein_goal, calorie_goal: profile.calorie_goal }} />
      </section>
      <section className="mat mt-2">
        <h2 className="text-title">Trainer links</h2>
        <StopLinks count={links.length} />
      </section>
      <section className="mat mt-2 space-y-3">
        <h2 className="text-title">Your data</h2>
        <Button asChild variant="line" wide><a href="/api/export" download>Download my data</a></Button>
        <form action={signOut.bind(null, "/welcome")}><Button type="submit" variant="line" wide>Sign out</Button></form>
        <DeleteEverything />
      </section>
    </>
  );
}
