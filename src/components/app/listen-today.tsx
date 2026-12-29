"use client";

import { SquareIcon, Volume2Icon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { CallFailed, callApi } from "@/lib/client";

type Language = "hi" | "en";
// Phones only allow sound that starts during a tap. Playing this silence first keeps the player allowed while we wait.
const SILENCE = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function ListenToday() {
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const [state, setState] = useState<{ stage: "idle" | "getting" | "playing" | "tap"; language?: Language; text?: string; problem?: string }>({ stage: "idle" });

  useEffect(() => () => { turn.current++; player.current?.pause(); }, []);

  const stop = () => { turn.current++; player.current?.pause(); setState((s) => ({ stage: "idle", text: s.text })); };

  const listen = async (language: Language) => {
    if (state.stage === "getting") return;
    const mine = ++turn.current;
    const audio = (player.current ??= new Audio());
    audio.onended = null;
    audio.onerror = null;
    audio.src = SILENCE;
    void audio.play().catch(() => {});
    setState({ stage: "getting", language });
    try {
      const { url, text } = await callApi<{ url: string; text: string }>("/api/ai/speak", { language });
      if (turn.current !== mine) return;
      audio.onended = () => turn.current === mine && setState({ stage: "idle", text });
      audio.onerror = () => turn.current === mine && setState({ stage: "idle", text, problem: "The sound could not be played. You can read it here." });
      audio.src = url;
      try {
        await audio.play();
        if (turn.current === mine) setState({ stage: "playing", language, text });
      } catch (error) {
        if (turn.current === mine && error instanceof DOMException && error.name === "NotAllowedError") setState({ stage: "tap", language, text });
      }
    } catch (error) {
      if (turn.current === mine) setState({ stage: "idle", problem: error instanceof CallFailed ? error.message : "That did not work. Try again." });
    }
  };

  const { stage, language, text, problem } = state;
  return (
    <div className="mt-5">
      <h2 className="flex items-center justify-center gap-2.5 text-body font-bold"><Volume2Icon aria-hidden className="size-6" />Listen to today</h2>
      {stage === "playing" ? (
        <Button variant="line" wide className="mt-3" onClick={stop}><SquareIcon className="size-5 fill-current" />Stop</Button>
      ) : stage === "tap" ? (
        <Button wide className="mt-3" onClick={() => { void player.current?.play().then(() => setState({ stage: "playing", language, text })).catch(() => setState({ stage: "idle", text, problem: "The sound could not be played. You can read it here." })); }}>Play</Button>
      ) : (
        <div className="mt-3 grid grid-cols-2 gap-gap">
          {(["hi", "en"] as const).map((l) => (
            <Button key={l} variant="line" lang={l} disabled={stage === "getting"} onClick={() => void listen(l)}>{stage === "getting" && language === l ? (l === "hi" ? "रुकिए" : "Getting it") : l === "hi" ? "हिन्दी" : "English"}</Button>
          ))}
        </div>
      )}
      {problem && <Notice className="mt-3">{problem}</Notice>}
      {text && <p role="status" className="mt-3 px-2">{text}</p>}
    </div>
  );
}
