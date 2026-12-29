"use client";

import { useState, useTransition } from "react";
import { deleteEverything, saveProfile, stopShareLinks } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { clearDrafts, trySave } from "@/lib/client";
import { ProfileFields, type ProfileValues } from "./profile-fields";

export function ProfileForm({ start: first }: { start: ProfileValues }) {
  const [values, setValues] = useState(first);
  const [result, setResult] = useState<{ ok: boolean; message?: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!busy) start(async () => setResult(await trySave(() => saveProfile(values)))); }}>
      <ProfileFields values={values} onChange={(v) => { setValues(v); setResult(null); }} />
      {result && (result.ok ? <Notice tone="good">Saved</Notice> : <Notice>{result.message}</Notice>)}
      <Button type="submit" size="big" wide disabled={busy}>{busy ? "Saving" : "Save"}</Button>
    </form>
  );
}

export function StopLinks({ count }: { count: number }) {
  const [result, setResult] = useState<{ ok: boolean; message?: string } | null>(null);
  const [busy, start] = useTransition();
  return (
    <div className="space-y-3">
      <p className="text-iron-soft">{count ? `${count} ${count === 1 ? "link is" : "links are"} open. Each one shows a single day and closes after 7 days.` : "No links are open."}</p>
      {result && (result.ok ? <Notice tone="good">All links are stopped</Notice> : <Notice>{result.message}</Notice>)}
      {count > 0 && <Button variant="line" wide disabled={busy} onClick={() => start(async () => setResult(await trySave(() => stopShareLinks())))}>{busy ? "Stopping" : "Stop all links"}</Button>}
    </div>
  );
}

export function DeleteEverything() {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  return (
    <>
      <Button variant="quiet" wide className="text-live" onClick={() => setOpen(true)}>Delete my account and data</Button>
      <Sheet open={open} onClose={() => { setOpen(false); setWord(""); }} title="Delete everything?" description="Your account, workouts, meals and photos will be gone. This cannot be undone.">
        <div className="grid gap-3">
          <Field label="Type DELETE to confirm"><Input value={word} autoCapitalize="characters" autoComplete="off" onChange={(e) => setWord(e.target.value)} /></Field>
          {problem && <Notice>{problem}</Notice>}
          <Button variant="danger" size="big" disabled={busy || word.trim().toUpperCase() !== "DELETE"} onClick={() => start(async () => {
            clearDrafts();
            const result = await trySave(() => deleteEverything());
            if (result && !result.ok) setProblem(result.message);
          })}>{busy ? "Deleting" : "Delete everything"}</Button>
          <Button variant="line" size="big" onClick={() => { setOpen(false); setWord(""); }}>Keep my account</Button>
        </div>
      </Sheet>
    </>
  );
}
