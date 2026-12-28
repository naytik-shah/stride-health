import { TopBar } from "@/components/app/top-bar";
import { getDay, requireUser, today } from "@/lib/data";

export default async function Today() {
  await requireUser();
  const { day } = await today();
  const view = await getDay(day);
  return <><TopBar title="Today" /><pre className="mat">{JSON.stringify(view.workouts, null, 1)}</pre></>;
}
