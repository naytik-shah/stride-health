"use client";

import { ArrowUpIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { APP } from "@/config/app";
import { CallFailed, callApi, useDraft } from "@/lib/client";
import { InBar, MicButton } from "./mic-button";
import { RECORDER_MESSAGE, useRecorder } from "./use-recorder";

type Stage = "idle" | "hearing" | "thinking";

/**
 * One box for speaking and typing. Speech is turned into text, the text is put in the box, then `onText` works on it.
 * If anything fails, the words stay in the box and the recording can be sent again.
 * With `inBar` the mic sits in the middle of the bottom bar and the box just above the bar. Without it, both are side by side.
 */
export function SpeakOrType({ purpose, hint, inBar = false, listenNow = false, onListening, draftKey, exercises, onText, manual }: {
  purpose: "workout" | "meal";
  hint: string;
  inBar?: boolean;
  /** Start listening without a tap on this mic: the user already tapped the mic on another screen. */
  listenNow?: boolean;
  onListening?: () => void;
  draftKey: string;
  exercises?: string[];
  /** Resolves when the words were understood. Throws CallFailed when not. */
  onText: (text: string) => Promise<void>;
  /** What to do without AI, shown after a failure. */
  manual: { label: string; go: () => void };
}) {
  const [saved, setSaved, ready] = useDraft<string>(draftKey, (v) => (typeof v === "string" ? v : null));
  const text = saved ?? "";
  const [stage, setStage] = useState<Stage>("idle");
  const [problem, setProblem] = useState<string | null>(null);
  const [unsent, setUnsent] = useState<Blob | null>(null);
  const [failedOnce, setFailedOnce] = useState(false);
  const alive = useRef(true);
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const fail = useCallback((error: unknown, fallback: string) => {
    setStage("idle");
    setFailedOnce(true);
    setProblem(error instanceof CallFailed ? error.message : fallback);
  }, []);

  const understand = useCallback(async (words: string) => {
    if (!words.trim()) {
      setProblem(purpose === "meal" ? "Say or type what you ate first." : "Say or type a set first.");
      box.current?.focus();
      return;
    }
    setProblem(null);
    setStage("thinking");
    try {
      await onText(words.trim());
      setSaved(null);
      setFailedOnce(false);
      if (alive.current) setStage("idle");
    } catch (error) {
      if (alive.current) fail(error, "I could not work that out. Your words are still in the box.");
    }
  }, [fail, onText, purpose, setSaved]);

  const hear = useCallback(async (audio: Blob) => {
    setProblem(null);
    setUnsent(audio);
    setStage("hearing");
    const form = new FormData();
    form.set("file", audio, "clip");
    form.set("for", purpose);
    if (exercises) form.set("exercises", exercises.join(","));
    let words: string;
    try {
      words = (await callApi<{ text: string }>("/api/ai/transcribe", form, 30)).text;
    } catch (error) {
      if (alive.current) fail(error, "I could not hear that. Try again.");
      return;
    }
    if (!alive.current) return;
    setUnsent(null);
    if (!words) return fail(new CallFailed("silent", "I heard nothing. Hold the phone closer and try again."), "");
    setSaved(words);
    await understand(words);
  }, [exercises, fail, purpose, setSaved, understand]);

  const onProblem = useCallback((p: keyof typeof RECORDER_MESSAGE) => { setProblem(RECORDER_MESSAGE[p]); setFailedOnce(p !== "short"); }, []);
  const mic = useRecorder(hear, onProblem);
  const live = mic.state === "on";
  const busy = stage !== "idle" || mic.state === "starting";
  const left = Math.max(0, Math.ceil(APP.maxRecordingSeconds - mic.seconds));

  const { start } = mic;
  useEffect(() => {
    if (!listenNow) return;
    const soon = setTimeout(() => { onListening?.(); setProblem(null); void start(); }, 0);
    return () => clearTimeout(soon);
  }, [listenNow, onListening, start]);

  const button = (
    <MicButton
      label={inBar ? (purpose === "meal" ? "Say a meal" : "Say a set") : undefined}
      state={live ? "live" : busy ? "busy" : "ready"}
      onClick={() => { if (live) return mic.stop(); setProblem(null); void start(); }}
    />
  );
  const body = (
    <>
      {problem && (
        <Notice className="mb-3">
          <p>{problem}</p>
          <div className="-mb-1 flex flex-wrap gap-x-5">
            {unsent && stage === "idle" && <Button variant="quiet" className="px-0" onClick={() => void hear(unsent)}>Send recording again</Button>}
            {failedOnce && <Button variant="quiet" className="px-0" onClick={manual.go}>{manual.label}</Button>}
          </div>
        </Notice>
      )}
      <div className="flex items-center gap-3">
        <div className={cn("min-w-0 flex-1 rounded-corner border-2 bg-mat has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-now", live ? "border-live" : "border-lift")}>
          {live || busy ? (
            <div role="status" className="flex min-h-13 flex-col justify-center px-3.5 py-1.5">
              <p className="font-bold">
                {live ? "Listening" : mic.state === "starting" ? "Opening the mic" : stage === "hearing" ? "Writing down your words" : "Thinking"}
              </p>
              <p className="line-clamp-2 text-small text-iron-soft">
                {live ? `Tap the red button when done. ${left} seconds left.` : stage === "thinking" ? `“${text}”` : stage === "hearing" ? "This takes a second or two." : "Allow the mic if your phone asks."}
              </p>
            </div>
          ) : (
            <form className="flex items-center" onSubmit={(e) => { e.preventDefault(); void understand(text); }}>
              <textarea
                ref={box}
                rows={text.length > 34 ? 2 : 1}
                value={text}
                disabled={!ready}
                maxLength={600}
                enterKeyHint="send"
                aria-label={purpose === "meal" ? "What you ate" : "Your sets"}
                placeholder={hint}
                onChange={(e) => { setSaved(e.target.value || null); setProblem(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void understand(text); } }}
                className="block min-h-13 min-w-0 flex-1 resize-none bg-transparent px-3.5 py-3.5 text-body placeholder:text-iron-soft focus:outline-none"
              />
              {text.trim() && (
                <Button type="submit" size="icon" className="mr-0.5 rounded-corner" aria-label="Use these words"><ArrowUpIcon className="size-6" /></Button>
              )}
            </form>
          )}
        </div>
        {!inBar && button}
      </div>
    </>
  );
  if (!inBar) return <div>{body}</div>;
  return (
    <>
      {/* Room, so the last thing on the page is never hidden behind the box. */}
      <div aria-hidden className={problem ? "h-66" : "h-26"} />
      <div className="fixed inset-x-0 bottom-[calc(var(--nav-height)+env(safe-area-inset-bottom))] z-10 border-t bg-mat pt-3 pb-11">
        <div className="mx-auto max-w-page px-edge">{body}</div>
      </div>
      <InBar>{button}</InBar>
    </>
  );
}
