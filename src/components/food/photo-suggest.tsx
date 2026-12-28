"use client";

import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { CallFailed, callApi } from "@/lib/client";
import { dataUrlToBlob } from "@/lib/photo";
import { cn } from "@/lib/utils";

/** The AI only suggests names. The user ticks what is right and says how much. Nothing is saved from here. */
export function PhotoSuggest({ photo, onConfirm }: { photo: string; onConfirm: (words: string) => Promise<void> }) {
  const [foods, setFoods] = useState<{ name: string; yes: boolean; amount: string }[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try { await work(); } catch (error) { setProblem(error instanceof CallFailed ? error.message : "That did not work. You can still say or type the foods."); }
    setBusy(false);
  };
  const look = () => run(async () => {
    const form = new FormData();
    form.set("file", dataUrlToBlob(photo), "meal.jpg");
    const { foods: names } = await callApi<{ foods: string[] }>("/api/ai/suggest-foods", form, 60);
    if (!names.length) throw new CallFailed("empty", "No food was recognised. Say or type what you ate.");
    setFoods(names.map((name) => ({ name, yes: false, amount: "" })));
  });
  const change = (i: number, part: object) => setFoods((all) => all && all.map((f, j) => (j === i ? { ...f, ...part } : f)));
  const chosen = foods?.filter((f) => f.yes) ?? [];
  const add = () => run(async () => {
    if (chosen.some((f) => !f.amount.trim())) throw new CallFailed("amount", "Write how much for each food you ticked, like 2 or 1 katori.");
    await onConfirm(chosen.map((f) => `${f.amount.trim()} ${f.name}`).join(", "));
  });

  if (!foods)
    return (
      <div className="mt-1">
        <Button variant="line" wide disabled={busy} onClick={look}>{busy ? "Looking at the photo" : "Suggest foods from the photo"}</Button>
        {problem && <Notice className="mt-3">{problem}</Notice>}
      </div>
    );
  return (
    <div className="mt-2">
      <h2 className="text-title">Which of these did you eat?</h2>
      <p className="text-iron-soft">These are guesses. Tick the right ones and write how much.</p>
      <ul className="mt-1">
        {foods.map((f, i) => (
          <li key={i} className="flex items-center gap-2 py-1">
            <button type="button" role="checkbox" aria-checked={f.yes} onClick={() => change(i, { yes: !f.yes })} className="flex min-h-tap min-w-0 flex-1 items-center gap-3 text-left">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-corner border-2", f.yes ? "border-food bg-food text-on-colour" : "border-iron")}>{f.yes && <CheckIcon aria-hidden className="size-6" />}</span>
              <span className="min-w-0 font-semibold break-words">{f.name}</span>
            </button>
            {f.yes && <Input className="w-32 shrink-0" value={f.amount} maxLength={30} aria-label={`${f.name}, how much`} placeholder="1 katori" onChange={(e) => change(i, { amount: e.target.value })} />}
          </li>
        ))}
      </ul>
      {problem && <Notice className="mt-2">{problem}</Notice>}
      <Button variant="food" wide className="mt-2" disabled={busy || !chosen.length} onClick={add}>{busy ? "Thinking" : "Use these foods"}</Button>
      <Button variant="quiet" wide disabled={busy} onClick={() => setFoods(null)}>None of these</Button>
    </div>
  );
}
