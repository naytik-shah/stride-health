"use client";

import { ArrowUpIcon, LoaderCircleIcon, MicIcon, SquareIcon } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { APP } from "@/config/app";
import { CallFailed, callApi, useDraft } from "@/lib/client";
import { RECORDER_MESSAGE, useRecorder } from "./use-recorder";

type Stage = "idle" | "hearing" | "thinking";

/**
 * One box for speaking and typing. Speech is turned into text, the text is put in the box, then `onText` works on it.
 * If anything fails, the words stay in the box and the recording can be sent again.
 */
export function SpeakOrType({ purpose, hint, tone, draftKey, exercises, onText, manual }: {
  purpose: "workout" | "meal";
  hint: string;
  tone: "lift" | "food";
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
  const colour = tone === "lift" ? "bg-lift" : "bg-food";
  const left = Math.max(0, Math.ceil(APP.maxRecordingSeconds - mic.seconds));

  return (
    <div>
      {problem && (
        <Notice className="mb-3">
          <p>{problem}</p>
          <div className="-mb-1 flex flex-wrap gap-x-4">
            {unsent && stage === "idle" && <Button variant="quiet" className="px-0" onClick={() => void hear(unsent)}>Send recording again</Button>}
            {failedOnce && <Button variant="quiet" className="px-0" onClick={manual.go}>{manual.label}</Button>}
          </div>
        </Notice>
      )}
      <div className="flex items-end gap-3">
        <div className={cn("relative min-w-0 flex-1 rounded-corner border-2 bg-mat", live ? "border-live" : "border-iron")}>
          {live || busy ? (
            <div role="status" className="flex min-h-18 flex-col justify-center px-3 py-2">
              <p className="text-title font-bold">
                {live ? "Listening" : mic.state === "starting" ? "Opening the mic" : stage === "hearing" ? "Writing down your words" : "Thinking"}
              </p>
              <p className="line-clamp-2 text-small text-iron-soft">
                {live ? `Tap the red button when done. ${left} seconds left.` : stage === "thinking" ? `“${text}”` : stage === "hearing" ? "This takes a second or two." : "Allow the mic if your phone asks."}
              </p>
            </div>
          ) : (
            <form className="flex items-end" onSubmit={(e) => { e.preventDefault(); void understand(text); }}>
              <textarea
                ref={box}
                rows={2}
                value={text}
                disabled={!ready}
                maxLength={600}
                enterKeyHint="send"
                aria-label={purpose === "meal" ? "What you ate" : "Your sets"}
                placeholder={hint}
                onChange={(e) => { setSaved(e.target.value || null); setProblem(null); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void understand(text); } }}
                className="min-h-18 min-w-0 flex-1 resize-none bg-transparent px-3 py-2 text-body placeholder:text-iron-soft focus:outline-none"
              />
              {text.trim() && (
                <Button type="submit" size="icon" className="m-1.5" aria-label="Use these words"><ArrowUpIcon className="size-6" /></Button>
              )}
            </form>
          )}
        </div>
        <button
          type="button"
          onClick={() => { if (live) return mic.stop(); setProblem(null); void mic.start(); }}
          disabled={busy}
          aria-label={live ? "Stop listening" : "Speak"}
          aria-pressed={live}
          className={cn(
            "relative grid size-19 shrink-0 place-items-center rounded-full text-on-colour ring-4 ring-inset ring-on-colour/35 transition-colors active:scale-95 disabled:opacity-70",
            live ? "bg-live" : colour,
          )}
        >
          {live && <span aria-hidden className="ring-live absolute inset-0 rounded-full bg-live" />}
          {live ? <SquareIcon className="relative size-7 fill-current" /> : busy ? <LoaderCircleIcon className="size-8 animate-spin" /> : <MicIcon className="size-8" />}
        </button>
      </div>
    </div>
  );
}
