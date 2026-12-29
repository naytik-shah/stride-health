"use client";

import { SendIcon } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { makeTrainerMessage } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { trySave } from "@/lib/client";
import { whatsappUrl } from "@/lib/logic/summary";

/** One tap: make the private link, write the message, open WhatsApp. The user picks the chat and sends it. */
export function SendToTrainer({ day, trainer, empty }: { day: string; trainer: string; empty: boolean }) {
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const going = useRef(false);
  const send = () => {
    if (going.current) return;
    going.current = true;
    setProblem(null);
    start(async () => {
      const result = await trySave(() => makeTrainerMessage(day));
      going.current = false;
      if (!result.ok) return setProblem(result.message.startsWith("Not saved") ? "No internet right now. Try again." : result.message);
      if ("message" in result) {
        setMessage(result.message);
        location.assign(whatsappUrl(result.message));
      }
    });
  };
  return (
    <div>
      <Button variant="iron" size="big" wide disabled={busy || empty} onClick={send}><SendIcon className="size-6" />{busy ? "Writing the message" : `Send to ${trainer || "trainer"}`}</Button>
      {empty && <p className="mt-3 px-2 text-center text-iron-soft">Log a set or a meal first. Then one tap opens WhatsApp with the day written out.</p>}
      {problem && <Notice className="mt-3">{problem}</Notice>}
      {message && (
        <div className="mt-3 px-2">
          <p>If WhatsApp did not open, open it again or copy the message.</p>
          <div className="flex gap-4">
            <Button asChild variant="quiet" className="px-0"><a href={whatsappUrl(message)}>Open WhatsApp</a></Button>
            <Button variant="quiet" className="px-0" onClick={async () => {
              try { await navigator.clipboard.writeText(message); setCopied(true); } catch { setProblem("Copying is blocked here. Hold your finger on the message below to copy it."); }
            }}>{copied ? "Copied" : "Copy message"}</Button>
          </div>
          <pre className="mt-1 rounded-corner bg-mat p-3.5 font-sans text-small whitespace-pre-wrap break-words select-text">{message}</pre>
        </div>
      )}
    </div>
  );
}
