"use client";

import { Trash2Icon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberBox } from "@/components/ui/number-box";
import { withAmount, type FoodItem } from "@/lib/logic/food";

const caption = "mt-0.5 block text-center text-small text-iron-soft";

export function ItemRow({ item, onChange, onRemove }: { item: FoodItem; onChange: (i: FoodItem) => void; onRemove: () => void }) {
  // Scale from the numbers as they were before typing began, so typing "1" then "10" does not lose accuracy.
  const before = useRef(item);
  const about = item.name || "New food";
  return (
    <li className="py-3">
      <div className="flex items-center gap-1">
        <Input aria-label="Food name" value={item.name} maxLength={80} placeholder="Food name" className="font-bold" onChange={(e) => onChange({ ...item, name: e.target.value })} />
        <Button variant="plain" size="icon" aria-label={`Remove ${about}`} className="-mr-2 text-iron-soft" onClick={onRemove}><Trash2Icon className="size-5" /></Button>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        <span><NumberBox label={`${about}, amount`} className="w-full" value={item.amount} onFocus={() => { before.current = item; }} onChange={(v) => onChange(withAmount(before.current, v))} /><span className={caption}>{item.assumed ? "guessed" : "amount"}</span></span>
        <span><Input aria-label={`${about}, unit`} value={item.unit} maxLength={20} autoCapitalize="none" placeholder="katori" className="px-1 text-center" onChange={(e) => onChange({ ...item, unit: e.target.value })} /><span className={caption}>unit</span></span>
        <span><NumberBox label={`${about}, protein in grams`} className="w-full" value={item.protein_g} onChange={(v) => onChange({ ...item, protein_g: v, source: "corrected" })} /><span className={caption}>protein g</span></span>
        <span><NumberBox whole label={`${about}, calories`} className="w-full" value={item.calories} onChange={(v) => onChange({ ...item, calories: v, source: "corrected" })} /><span className={caption}>calories</span></span>
      </div>
      {item.source === "corrected" && <p className="mt-1 text-small text-iron-soft">Your numbers. They will be used next time too.</p>}
    </li>
  );
}
