"use client";

import { CheckIcon, Trash2Icon } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { addSupplement, removeSupplement, setSupplementsOn, tickSupplement } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Switch } from "@/components/ui/switch";
import { APP } from "@/config/app";
import { trySave } from "@/lib/client";
import { sortSupplements, type Supplement } from "@/lib/logic/supplements";
import { friendlyClock } from "@/lib/logic/time";
import { cn } from "@/lib/utils";

/** On Today: what is due now, with one big tick each. */
export function SupplementTicks({ list, clock }: { list: Supplement[]; clock: string }) {
  const [shown, tick] = useOptimistic(list, (all, change: { id: string; taken: boolean }) => all.map((s) => (s.id === change.id ? { ...s, taken: change.taken } : s)));
  const [problem, setProblem] = useState<string | null>(null);
  const [, start] = useTransition();
  const { now, later } = sortSupplements(shown, clock);
  const set = (s: Supplement) => {
    setProblem(null);
    start(async () => {
      tick({ id: s.id, taken: !s.taken });
      const result = await trySave(() => tickSupplement(s.id, !s.taken));
      if (!result.ok) setProblem(result.message);
    });
  };
  const time = (s: Supplement) => friendlyClock(s.at_time.slice(0, 5));
  return (
    <section className="mat mt-gap">
      <h2 className="text-title">Supplements</h2>
      {problem && <Notice className="mt-2">{problem}</Notice>}
      <ul>
        {now.map((s) => (
          <li key={s.id}>
            <button type="button" role="checkbox" aria-checked={s.taken} onClick={() => set(s)} className="flex min-h-14 w-full items-center gap-3 text-left">
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-corner border-2", s.taken ? "border-lift bg-lift text-on-colour" : "border-lift")}>{s.taken && <CheckIcon aria-hidden className="size-6" />}</span>
              <span className={cn("min-w-0 flex-1 break-words", s.taken ? "text-iron-soft" : "font-bold")}>{s.name}</span>
              <span className="shrink-0 text-small text-iron-soft">{s.taken ? "Taken" : time(s)}</span>
            </button>
          </li>
        ))}
      </ul>
      {later.length > 0 && <p className="mt-1 text-iron-soft">Later: {later.map((s) => `${s.name} ${time(s)}`).join(", ")}</p>}
    </section>
  );
}

export function SupplementSettings({ on, list }: { on: boolean; list: Supplement[] }) {
  const [shownOn, setShownOn] = useOptimistic(on);
  const [name, setName] = useState("");
  const [time, setTime] = useState("09:00");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <div>
      <label className="flex min-h-tap items-center justify-between gap-3">
        <span className="text-title font-bold">Supplements</span>
        <Switch aria-label="Supplements" checked={shownOn} onCheckedChange={(next) => { setProblem(null); start(async () => {
          setShownOn(next);
          const result = await trySave(() => setSupplementsOn(next));
          if (!result.ok) setProblem(result.message);
        }); }} />
      </label>
      <p className="text-iron-soft">{shownOn ? `Each one shows on Today when its time comes. ${APP.name} does not give advice on what to take.` : "Off. Turn it on to tick off things like whey or creatine each day."}</p>
      {problem && <Notice className="mt-3">{problem}</Notice>}
      {shownOn && (
        <>
          {list.length > 0 && (
            <ul className="mt-2 divide-y">
              {list.map((s) => (
                <li key={s.id} className="flex items-center gap-3 py-1">
                  <span className="min-w-0 flex-1 break-words"><b>{s.name}</b> <span className="text-iron-soft">{friendlyClock(s.at_time.slice(0, 5))}</span></span>
                  <Button variant="plain" size="icon" className="-mr-3 text-iron-soft" aria-label={`Remove ${s.name}`} disabled={busy} onClick={() => { setProblem(null); start(async () => { const r = await trySave(() => removeSupplement(s.id)); if (!r.ok) setProblem(r.message); }); }}><Trash2Icon className="size-6" /></Button>
                </li>
              ))}
            </ul>
          )}
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); if (busy) return; setProblem(null); start(async () => {
            const result = await trySave(() => addSupplement({ name, time }));
            if (!result.ok) return setProblem(result.message);
            setName("");
          }); }}>
            <div className="grid grid-cols-[1fr_8.5rem] gap-2">
              <Field label="Name"><Input value={name} maxLength={60} autoComplete="off" placeholder="Creatine" onChange={(e) => setName(e.target.value)} /></Field>
              <Field label="Time"><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
            </div>
            <Button type="submit" variant="line" wide disabled={busy}>Add supplement</Button>
          </form>
        </>
      )}
    </div>
  );
}
