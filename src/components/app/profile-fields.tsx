"use client";

import { Field, Input } from "@/components/ui/input";
import { NumberBox } from "@/components/ui/number-box";

export interface ProfileValues { name: string; trainer_name: string; protein_goal: number | null; calorie_goal: number | null }

export function ProfileFields({ values, onChange }: { values: ProfileValues; onChange: (v: ProfileValues) => void }) {
  const set = <K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) => onChange({ ...values, [key]: value });
  return (
    <>
      <Field label="Your name" hint="Your trainer sees this name.">
        <Input value={values.name} maxLength={60} autoComplete="given-name" onChange={(e) => set("name", e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Protein goal" hint="Grams a day">
          <NumberBox whole label="Protein goal in grams a day" className="w-full" value={values.protein_goal} onChange={(v) => set("protein_goal", v)} />
        </Field>
        <Field label="Calorie goal" hint="Optional">
          <NumberBox whole label="Calorie goal a day" className="w-full" value={values.calorie_goal} onChange={(v) => set("calorie_goal", v)} />
        </Field>
      </div>
      <Field label="Trainer's name" hint="Optional">
        <Input value={values.trainer_name} maxLength={60} autoComplete="off" onChange={(e) => set("trainer_name", e.target.value)} />
      </Field>
    </>
  );
}
