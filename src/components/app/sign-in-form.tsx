"use client";

import { useState, useTransition } from "react";
import { enter } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Notice } from "@/components/ui/notice";
import { trySave } from "@/lib/client";

export function SignInForm() {
  const [mode, setMode] = useState<"create" | "sign-in">("create");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const creating = mode === "create";
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        setProblem(null);
        start(async () => {
          const result = await trySave(() => enter(mode, { email, password }));
          if (result && !result.ok) setProblem(result.message);
        });
      }}
    >
      <h2 className="text-[1.625rem] leading-tight">{creating ? "Create your account" : "Sign in"}</h2>
      <Field label="Email">
        <Input type="email" inputMode="email" autoComplete="email" autoCapitalize="none" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password" hint={creating ? "At least 8 characters" : undefined}>
        <span className="relative block">
          <Input type={show ? "text" : "password"} autoComplete={creating ? "new-password" : "current-password"} className="pr-18" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button type="button" onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 px-4 font-bold">{show ? "Hide" : "Show"}</button>
        </span>
      </Field>
      {problem && <Notice>{problem}</Notice>}
      <Button type="submit" size="big" wide disabled={busy}>{busy ? "One moment" : creating ? "Create account" : "Sign in"}</Button>
      <Button variant="quiet" wide className="mt-0" onClick={() => { setMode(creating ? "sign-in" : "create"); setProblem(null); }}>
        {creating ? "I already have an account" : "I need a new account"}
      </Button>
    </form>
  );
}
