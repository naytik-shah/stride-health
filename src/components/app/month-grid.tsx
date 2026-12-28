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
      <div className="flex items-center justify-between">
        <Link href={`/history?month=${before}`} aria-label="Month before" className={cn(arrow, "-ml-3")}><ChevronLeftIcon className="size-7" /></Link>
        <h2 className="text-title">{title}</h2>
        {month < today.slice(0, 7) ? <Link href={`/history?month=${after}`} aria-label="Month after" className={cn(arrow, "-mr-3")}><ChevronRightIcon className="size-7" /></Link> : <span className="size-9" />}
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-small text-iron-soft">{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i}>{d}</span>)}</div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          if (d.slice(0, 7) !== month) return <span key={d} />;
          const mark = marks[d];
          const what = [mark?.workout && "workout", mark?.food && "food"].filter(Boolean).join(" and ") || "nothing logged";
          const inside = (
            <>
              <span className={cn("grid size-8 place-items-center rounded-full", d === today && "bg-iron text-on-colour")}>{Number(d.slice(8))}</span>
              <span className="flex h-2 gap-0.5">
                {mark?.workout && <span className="h-2 w-3 rounded-sm bg-lift" />}
                {mark?.food && <span className="h-2 w-3 rounded-sm bg-food" />}
              </span>
            </>
          );
          const cell = "plate-number flex min-h-14 flex-col items-center justify-center gap-0.5 text-[1.3rem]";
          return d > today ? <span key={d} className={cn(cell, "text-line")}>{inside}</span>
            : <Link key={d} href={`/history/${d}`} prefetch={false} aria-label={`${shortDay(d)}: ${what}`} className={cn(cell, !mark && d !== today && "text-iron-soft")}>{inside}</Link>;
        })}
      </div>
      <p className="mt-2 flex gap-5 text-small">
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-lift" />Workout</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-food" />Food</span>
      </p>
    </div>
  );
}
