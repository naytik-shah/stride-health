import { shortDay } from "@/lib/logic/time";
import { change, type Recap } from "@/lib/logic/week";

export function WeekRecap({ recap }: { recap: Recap }) {
  const { thisWeek: now, lastWeek: before } = recap;
  const nothing = !now.loggedDays && !now.workouts && !before.loggedDays && !before.workouts;
  // The week is still running, so a lower workout count is not called "less". Last week's number is shown instead.
  const rows = [
    { label: "Protein a day", value: now.protein === null ? null : `${now.protein} g`, note: change(now.protein, before.protein, "g") },
    { label: "Calories a day", value: now.calories === null ? null : now.calories.toLocaleString("en-IN"), note: change(now.calories, before.calories) },
    { label: "Workouts done", value: String(now.workouts), note: !before.workouts ? null : now.workouts > before.workouts ? change(now.workouts, before.workouts) : `${before.workouts} last week` },
  ];
  return (
    <section className="mat mt-gap" aria-label="This week">
      <h2 className="text-title">This week</h2>
      <p className="text-iron-soft">{shortDay(recap.from)} to {shortDay(recap.to)}</p>
      {nothing ? <p className="mt-2 text-iron-soft">Your averages show here after you log a meal or a workout.</p> : (
        <>
          <dl className="mt-1 divide-y">
            {rows.map((r) => (
              <div key={r.label} className="flex items-center justify-between gap-3 py-3.5">
                <dt><span className="block font-bold">{r.label}</span>{r.note && <span className="block text-small text-iron-soft">{r.note[0].toUpperCase() + r.note.slice(1)}</span>}</dt>
                <dd className="plate-number shrink-0 text-number [font-stretch:105%]">{r.value ?? <span className="text-small font-normal tracking-normal text-iron-soft">No meals counted</span>}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-1 text-small text-iron-soft">Estimates. Protein and calories are the average of {now.loggedDays === 1 ? "the 1 day" : `the ${now.loggedDays} days`} with a counted meal this week.</p>
        </>
      )}
    </section>
  );
}
