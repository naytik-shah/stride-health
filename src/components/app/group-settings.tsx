"use client";

import { SendIcon } from "lucide-react";
import { useState, useTransition } from "react";
import { createGroup, joinGroup, leaveGroup, type Result } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { Sheet } from "@/components/ui/sheet";
import { APP } from "@/config/app";
import { trySave } from "@/lib/client";
import type { Group } from "@/lib/data";

export function GroupSettings({ group }: { group: Group | null }) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [problem, setProblem] = useState<{ at: "join" | "create" | "leave" | "copy"; words: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, start] = useTransition();
  const run = (at: "join" | "create" | "leave", step: () => Promise<Result>) => {
    if (busy) return;
    setProblem(null);
    start(async () => {
      const result = await trySave(step);
      if (!result.ok) return setProblem({ at, words: result.message });
      setLeaving(false); setCode(""); setName(""); setCopied(false);
    });
  };
  const rule = "Friends see your name, the name of the workout you finished and the time. They never see weights, meals or photos.";

  if (group)
    return (
      <div className="mt-1">
        <p className="text-iron-soft">{rule}</p>
        <p className="mt-3 break-words">You are in <b>{group.name}</b>. Friends join with this code:</p>
        <p className="plate-number mt-2 text-[2.125rem] leading-none tracking-wide select-all">{group.code}</p>
        <Button asChild variant="lift" size="big" wide className="mt-4">
          <a href={`https://wa.me/?text=${encodeURIComponent(`Train with me on ${APP.name}. Open ${APP.liveLink} , go to Friends and join ${group.name} with this code: ${group.code}`)}`} target="_blank" rel="noreferrer"><SendIcon aria-hidden className="size-6" />Share invite</a>
        </Button>
        <div className="mt-3 grid grid-cols-2 gap-gap">
          <Button variant="line" onClick={async () => { try { await navigator.clipboard.writeText(group.code); setCopied(true); } catch { setProblem({ at: "copy", words: "Copying is blocked here. Read the code out instead." }); } }}>{copied ? "Copied" : "Copy code"}</Button>
          <Button variant="quiet" className="text-live" onClick={() => setLeaving(true)}>Leave group</Button>
        </div>
        {problem?.at === "copy" && <Notice className="mt-3">{problem.words}</Notice>}
        <Sheet open={leaving} onClose={() => setLeaving(false)} title={`Leave ${group.name}?`} description="Your finished workouts disappear from the group. You can join again with the code.">
          <div className="grid gap-2">
            {problem?.at === "leave" && <Notice>{problem.words}</Notice>}
            <Button variant="danger" size="big" disabled={busy} onClick={() => run("leave", leaveGroup)}>{busy ? "Leaving" : "Leave group"}</Button>
            <Button variant="line" size="big" onClick={() => setLeaving(false)}>Stay</Button>
          </div>
        </Sheet>
      </div>
    );

  return (
    <div className="mt-1 space-y-4">
      <p className="text-iron-soft">{rule}</p>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run("join", () => joinGroup(code)); }}>
        <Field label="Code from a friend"><Input value={code} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={12} onChange={(e) => setCode(e.target.value)} /></Field>
        {problem?.at === "join" && <Notice>{problem.words}</Notice>}
        <Button type="submit" variant="line" wide disabled={busy}>Join group</Button>
      </form>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); run("create", () => createGroup(name)); }}>
        <Field label="Or start a new group" hint="Give it a name, like Morning batch"><Input value={name} autoComplete="off" maxLength={40} onChange={(e) => setName(e.target.value)} /></Field>
        {problem?.at === "create" && <Notice>{problem.words}</Notice>}
        <Button type="submit" variant="line" wide disabled={busy}>Create group</Button>
      </form>
    </div>
  );
}
