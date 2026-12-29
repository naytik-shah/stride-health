import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";
import type { MonthMark } from "@/lib/data";
import { addDays, shortDay, weekStart, type Day } from "@/lib/logic/time";
import { cn } from "@/lib/utils";

export function MonthGrid({ month, marks, today }: { month: string; marks: Record<Day, MonthMark>; today: Day }) {
  const first = `${month}-01`;
  const start = weekStart(first);
  const days: Day[] = [];
  for (let d = start; d.slice(0, 7) <= month || days.length % 7; d = addDays(d, 1)) days.push(d);
  const title = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${first}T00:00:00Z`));
  const before = addDays(first, -1).slice(0, 7);
  const after = addDays(`${month}-28`, 4).slice(0, 7);
  const arrow = "grid size-tap place-items-center";
  return (
    <div>
      <div className="-mt-2 flex items-center justify-between">
        <Link href={`/history?month=${before}`} aria-label="Month before" className={cn(arrow, "-ml-3")}><ChevronLeftIcon className="size-7" /></Link>
        <h2 className="text-title">{title}</h2>
        {month < today.slice(0, 7) ? <Link href={`/history?month=${after}`} aria-label="Month after" className={cn(arrow, "-mr-3")}><ChevronRightIcon className="size-7" /></Link> : <span aria-hidden className={cn(arrow, "-mr-3 text-line")}><ChevronRightIcon className="size-7" /></span>}
      </div>
      <div aria-hidden className="-mx-1.5 mt-1 mb-1 grid grid-cols-7 text-center text-small text-iron-soft">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="-mx-1.5 grid grid-cols-7">
        {days.map((d) => {
          if (d.slice(0, 7) !== month) return <span key={d} />;
          const mark = marks[d];
          const what = [mark?.workout && "workout", mark?.food && "food"].filter(Boolean).join(" and ") || "nothing logged";
          const look = d === today ? "bg-now text-iron font-bold" : mark?.workout ? "bg-lift text-on-colour font-bold" : mark?.food ? "bg-food-wash text-iron font-bold" : "text-iron-soft";
          const inside = <span className={cn("grid size-11 place-items-center rounded-full", look)}>{Number(d.slice(8))}</span>;
          const cell = "grid min-h-12.5 place-items-center";
          return d > today ? <span key={d} className={cell}>{inside}</span>
            : <Link key={d} href={`/history/${d}`} prefetch={false} aria-label={`${shortDay(d)}: ${what}`} className={cell}>{inside}</Link>;
        })}
      </div>
      <p className="mt-3 flex gap-5 text-small">
        {[["bg-lift", "Workout"], ["bg-food-wash", "Food only"], ["bg-now", "Today"]].map(([colour, word]) => <span key={word} className="flex items-center gap-2"><span className={cn("size-3.5 rounded-full", colour)} />{word}</span>)}
      </p>
    </div>
  );
}
