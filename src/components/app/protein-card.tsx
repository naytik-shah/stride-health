import Link from "next/link";
import type { Profile } from "@/lib/data";
import { isCounted, MEAL_KINDS, MEAL_LABEL, proteinLeft, totals, type Meal } from "@/lib/logic/food";
import { cn } from "@/lib/utils";

/** Protein left today, with one plate on the bar for every meal. The newest meal is orange. */
export function ProteinCard({ profile, meals }: { profile: Profile; meals: Meal[] }) {
  const eaten = totals(meals.flatMap((m) => m.items));
  const goal = profile.protein_goal;
  const result = proteinLeft(goal, eaten.protein);
  const had = Math.round(eaten.protein);
  const big = result && result.left > 0 ? result.left : had;
  const uncounted = meals.filter((m) => !isCounted(m)).length;

  const plates = [...meals].sort((a, b) => +new Date(a.eaten_at) - +new Date(b.eaten_at)).map((m) => ({ id: m.id, kind: m.kind, grams: totals(m.items).protein })).filter((m) => m.grams > 0);
  const whole = Math.max(goal ?? 0, eaten.protein) || 1; // past the goal, the plates shrink to fit
  const perMeal = MEAL_KINDS.map((kind) => ({ kind, grams: plates.filter((m) => m.kind === kind).reduce((n, m) => n + m.grams, 0) })).filter((m) => m.grams > 0)
    .map((m, i) => `${i ? MEAL_LABEL[m.kind].toLowerCase() : MEAL_LABEL[m.kind]} ${Math.round(m.grams)} g`).join(", ");

  return (
    <section className="deep-card" aria-label="Protein today">
      <p className="flex items-end gap-3.5">
        <span className={cn("plate-number -ml-1 pt-5", big > 99 ? "text-[5.75rem] leading-[0.74]" : "text-giant")}>{big}</span>
        <span className="-mb-1 text-title font-bold">g protein<br />{result ? (result.left > 0 ? "left today" : "eaten, goal reached") : "eaten today"}</span>
      </p>
      {goal ? (
        <div role="progressbar" aria-label="Protein eaten" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={Math.min(had, goal)} aria-valuetext={`About ${had} g eaten, goal ${goal} g`} className="relative mt-6 flex h-11 items-center">
          <span className="absolute inset-x-0 h-2 rounded-full bg-deep-line" />
          {plates.map((m, i) => {
            const share = (m.grams / whole) * 100;
            return <span key={m.id} style={{ width: `calc(${share}% - ${i < plates.length - 1 ? 3 : 0}px)` }} className={cn("plate relative shrink-0", i < plates.length - 1 ? "mr-0.75" : "bg-now")}>{share >= 9 && Math.round(m.grams)}</span>;
          })}
        </div>
      ) : null}
      <div className={cn("flex justify-between gap-4 text-small text-deep-soft", goal ? "mt-3" : "mt-6")}>
        <p>{perMeal || "No meals counted yet"}</p>
        {goal ? <p className="shrink-0">Goal {goal} g</p> : null}
      </div>
      {!goal && <p className="mt-1"><Link href="/settings" className="inline-flex min-h-tap items-center font-bold underline underline-offset-4">Set a protein goal</Link> to see how much is left.</p>}
      {(eaten.calories > 0 || Boolean(profile.calorie_goal)) && (
        <div className="mt-5 flex items-end justify-between gap-6 border-t border-deep-line pt-4 text-small text-deep-soft">
          <p>Calories<b className="block text-[1.625rem] leading-tight text-on-colour">{Math.round(eaten.calories).toLocaleString("en-IN")}</b>{profile.calorie_goal ? `of ${profile.calorie_goal.toLocaleString("en-IN")}` : "eaten"}</p>
          <p className="max-w-40 text-right">Protein and calories are estimates.</p>
        </div>
      )}
      {uncounted > 0 && <p className="mt-3 text-small text-deep-soft">{uncounted} {uncounted === 1 ? "meal is" : "meals are"} not counted yet.</p>}
    </section>
  );
}
