import type { Metadata } from "next";
import { MonthGrid } from "@/components/app/month-grid";
import { Badges } from "@/components/app/progress";
import { WeekRecap } from "@/components/app/week-recap";
import { TopBar } from "@/components/app/top-bar";
import { getBadges, getMonth, getRecap, requireUser, today } from "@/lib/data";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ month?: string | string[] }> }) {
  await requireUser();
  const { day } = await today();
  const asked = (await searchParams).month;
  const month = typeof asked === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) && asked <= day.slice(0, 7) ? asked : day.slice(0, 7);
  const [marks, recap, badges] = await Promise.all([getMonth(month), getRecap(), getBadges()]);
  return (
    <>
      <TopBar title="History" />
      <section className="mat mt-gap">
        <MonthGrid month={month} marks={marks} today={day} />
        {Object.keys(marks).length === 0 && <p className="mt-3 text-iron-soft">Nothing logged this month yet. Log a set or a meal and the day gets a mark here.</p>}
      </section>
      <WeekRecap recap={recap} />
      <Badges list={badges} />
    </>
  );
}
