"use client";

import { RotateCcwIcon } from "lucide-react";
import { useState } from "react";
import { Notice } from "@/components/ui/notice";
import { describeItem, MEAL_LABEL, totals, type FoodItem, type Meal, type MealKind } from "@/lib/logic/food";

/** "Same as yesterday" and recent meals. One tap saves, and the next screen has Undo. */
export function RepeatMeal({ kind, repeat, busy, problem, onPick }: {
  kind: MealKind; repeat: { recent: Meal[]; yesterday: Meal[] }; busy: boolean; problem: string | null; onPick: (id: string, items: FoodItem[]) => void;
}) {
  // A choice keeps its id, so trying again after a lost connection cannot save it twice.
  const [ids] = useState(() => new Map<string, string>());
  const idFor = (key: string) => ids.get(key) ?? ids.set(key, crypto.randomUUID()).get(key)!;
  const yesterday = repeat.yesterday.filter((m) => m.kind === kind).flatMap((m) => m.items);
  const words = (items: FoodItem[]) => items.map(describeItem).join(", ");
  const recent = repeat.recent.filter((m) => words(m.items) !== words(yesterday)).slice(0, 5);
  if (!yesterday.length && !recent.length) return null;
  const label = MEAL_LABEL[kind].toLowerCase();
  const row = (key: string, title: string | null, items: FoodItem[]) => (
    <li key={key}>
      <button type="button" disabled={busy} onClick={() => onPick(idFor(`${kind}:${key}`), items)} className="flex min-h-16 w-full items-center gap-3 py-3 text-left active:scale-[0.98] disabled:opacity-45">
        <RotateCcwIcon aria-hidden className="size-6 shrink-0 text-food" />
        <span className="min-w-0 flex-1">
          {title && <b className="block">{title}</b>}
          <span className="block break-words">{words(items)}</span>
        </span>
        <span className="shrink-0 text-right"><b className="block text-title">{Math.round(totals(items).protein)} g</b><span className="block text-small text-iron-soft">protein</span></span>
      </button>
    </li>
  );
  return (
    <section className="mat mt-gap">
      <h2 className="text-title">Eat it again</h2>
      <p className="text-iron-soft">One tap saves it as {label}.</p>
      {problem && <Notice className="mt-3">{problem}</Notice>}
      <ul className="mt-1 divide-y">
        {yesterday.length > 0 && row("yesterday", "Same as yesterday", yesterday)}
        {recent.map((m) => row(m.id, null, m.items))}
      </ul>
    </section>
  );
}
