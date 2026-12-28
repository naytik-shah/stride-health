"use client";

import { useState, useTransition } from "react";
import { deleteWorkout } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { trySave } from "@/lib/client";

export function DeleteWorkout({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <>
      <Button variant="quiet" className="mt-1 px-0 text-iron-soft" onClick={() => setOpen(true)}>Delete workout</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete this workout?" description="Its sets are deleted too. This cannot be undone.">
        <div className="grid gap-2">
          {problem && <Notice>{problem}</Notice>}
          <Button variant="danger" size="big" disabled={busy} onClick={() => start(async () => {
            const result = await trySave(() => deleteWorkout(id));
            if (result.ok) setOpen(false);
            else setProblem(result.message);
          })}>{busy ? "Deleting" : "Delete workout"}</Button>
          <Button variant="line" size="big" onClick={() => setOpen(false)}>Keep it</Button>
        </div>
      </Sheet>
    </>
  );
}
