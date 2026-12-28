"use client";

import { useState, useTransition } from "react";
import { finishSetup } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { trySave } from "@/lib/client";
import { ProfileFields, type ProfileValues } from "./profile-fields";

export function SetupForm() {
  const [values, setValues] = useState<ProfileValues>({ name: "", trainer_name: "", protein_goal: null, calorie_goal: null });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const go = (form: ProfileValues | null) => {
    if (busy) return;
    setProblem(null);
    start(async () => {
      const result = await trySave(() => finishSetup(form, Intl.DateTimeFormat().resolvedOptions().timeZone));
      if (result && !result.ok) setProblem(result.message);
    });
  };
  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); go(values); }}>
      <ProfileFields values={values} onChange={setValues} />
      {problem && <Notice>{problem}</Notice>}
      <Button type="submit" size="big" wide disabled={busy}>{busy ? "Saving" : "Save and start"}</Button>
      <Button variant="quiet" wide disabled={busy} onClick={() => go(null)}>Skip for now</Button>
    </form>
  );
}
