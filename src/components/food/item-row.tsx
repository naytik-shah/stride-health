"use client";

import { PencilIcon, Trash2Icon } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberBox } from "@/components/ui/number-box";
import { describeItem, withAmount, type FoodItem } from "@/lib/logic/food";
import { fromTable } from "@/lib/logic/food-table";

const caption = "mt-1 block text-center text-small text-iron-soft";

/** One food: protein first and largest, then calories. The pencil opens the boxes to correct it. */
export function ItemRow({ item, onChange, onRemove }: { item: FoodItem; onChange: (i: FoodItem) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(!item.name); // a food added by hand starts open
  // Scale from the numbers as they were before typing began, so typing "1" then "10" does not lose accuracy.
  const before = useRef(item);
  const about = item.name || "New food";
  const words = item.name ? describeItem(item) : "New food";
  const mine = (part: Partial<FoodItem>) => onChange({ ...item, ...part, source: "corrected", from_table: false });
  return (
    <li className="py-4">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 pt-1 font-bold break-words">{words.charAt(0).toUpperCase() + words.slice(1)}{item.assumed && <span className="block text-small font-normal text-iron-soft">Amount guessed</span>}</p>
        <Button variant="plain" size="icon" aria-expanded={open} aria-label={open ? `Close ${about}` : `Change ${about}`} className="-mt-2 -mr-3 text-iron-soft" onClick={() => setOpen(!open)}><PencilIcon className="size-6" /></Button>
      </div>
      <dl className="flex gap-10">
        <div className="flex flex-col-reverse"><dt className="text-small text-iron-soft">protein</dt><dd className="text-title font-bold">{item.protein_g === null ? "–" : `${Math.round(item.protein_g)} g`}</dd></div>
        <div className="flex flex-col-reverse"><dt className="text-small text-iron-soft">calories</dt><dd className="font-bold">{item.calories === null ? "–" : Math.round(item.calories).toLocaleString("en-IN")}</dd></div>
      </dl>
      {open && (
        <div className="mt-3">
          <p className="text-small text-iron-soft">{item.source === "corrected" ? "Your numbers. They will be used next time too." : item.from_table ? "From the food table" : "AI estimate"}</p>
          <div className="mt-2 flex items-center gap-1">
            <Input aria-label="Food name" value={item.name} maxLength={80} placeholder="Food name" className="font-bold" onChange={(e) => onChange(fromTable({ ...item, name: e.target.value }))} />
            <Button variant="plain" size="icon" aria-label={`Remove ${about}`} className="-mr-3 text-iron-soft" onClick={onRemove}><Trash2Icon className="size-6" /></Button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-x-gap gap-y-3">
            <span><NumberBox label={`${about}, amount`} className="w-full" value={item.amount} onFocus={() => { before.current = item; }} onChange={(v) => onChange(fromTable(withAmount(before.current, v)))} /><span className={caption}>{item.assumed ? "amount, guessed" : "amount"}</span></span>
            <span><Input aria-label={`${about}, unit`} value={item.unit} maxLength={20} autoCapitalize="none" placeholder="katori" className="px-1 text-center" onChange={(e) => onChange(fromTable({ ...item, unit: e.target.value }))} /><span className={caption}>unit</span></span>
            <span><NumberBox label={`${about}, protein in grams`} className="w-full" value={item.protein_g} onChange={(v) => mine({ protein_g: v })} /><span className={caption}>protein g</span></span>
            <span><NumberBox whole label={`${about}, calories`} className="w-full" value={item.calories} onChange={(v) => mine({ calories: v })} /><span className={caption}>calories</span></span>
          </div>
        </div>
      )}
    </li>
  );
}
