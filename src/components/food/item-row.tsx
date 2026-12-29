"use client";

import { Trash2Icon } from "lucide-react";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberBox } from "@/components/ui/number-box";
import { foodTitle, itemNumbers, withAmount, type FoodItem } from "@/lib/logic/food";
import { fromTable } from "@/lib/logic/food-table";

const caption = "mt-0.5 block text-center text-small text-iron-soft";

export function ItemRow({ item, onChange, onRemove }: { item: FoodItem; onChange: (i: FoodItem) => void; onRemove: () => void }) {
  // Scale from the numbers as they were before typing began, so typing "1" then "10" does not lose accuracy.
  const before = useRef(item);
  const about = item.name || "New food";
  const mine = (part: Partial<FoodItem>) => onChange({ ...item, ...part, source: "corrected", from_table: false });
  return (
    <li className="py-3">
      <p className="text-title font-bold break-words">{item.name ? foodTitle(item) : "New food"}</p>
      <p>{itemNumbers(item)}</p>
      <p className="text-small text-iron-soft">{item.source === "corrected" ? "Your numbers. They will be used next time too." : item.from_table ? "From the food table" : "AI estimate"}</p>
      <div className="mt-2 flex items-center gap-1">
        <Input aria-label="Food name" value={item.name} maxLength={80} placeholder="Food name" className="font-bold" onChange={(e) => onChange(fromTable({ ...item, name: e.target.value }))} />
        <Button variant="plain" size="icon" aria-label={`Remove ${about}`} className="-mr-2 text-iron-soft" onClick={onRemove}><Trash2Icon className="size-5" /></Button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <span><NumberBox label={`${about}, amount`} className="w-full" value={item.amount} onFocus={() => { before.current = item; }} onChange={(v) => onChange(fromTable(withAmount(before.current, v)))} /><span className={caption}>{item.assumed ? "amount, guessed" : "amount"}</span></span>
        <span><Input aria-label={`${about}, unit`} value={item.unit} maxLength={20} autoCapitalize="none" placeholder="katori" className="px-1 text-center" onChange={(e) => onChange(fromTable({ ...item, unit: e.target.value }))} /><span className={caption}>unit</span></span>
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2">
        <span><NumberBox label={`${about}, protein in grams`} className="w-full" value={item.protein_g} onChange={(v) => mine({ protein_g: v })} /><span className={caption}>protein g</span></span>
        <span><NumberBox label={`${about}, carbs in grams`} className="w-full" value={item.carbs_g ?? null} onChange={(v) => mine({ carbs_g: v })} /><span className={caption}>carbs g</span></span>
        <span><NumberBox label={`${about}, fat in grams`} className="w-full" value={item.fat_g ?? null} onChange={(v) => mine({ fat_g: v })} /><span className={caption}>fat g</span></span>
        <span><NumberBox whole label={`${about}, calories`} className="w-full" value={item.calories} onChange={(v) => mine({ calories: v })} /><span className={caption}>calories</span></span>
      </div>
    </li>
  );
}
