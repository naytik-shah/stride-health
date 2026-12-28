"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { APP } from "@/config/app";

export type RecorderProblem = "blocked" | "none" | "short" | "unsupported";
export const RECORDER_MESSAGE: Record<RecorderProblem, string> = {
  blocked: "The mic is off for this app. Type it below, or allow the mic in your browser settings.",
  none: "No mic was found. Type it below.",
  short: "That was too short. Tap the mic, speak, then tap again.",
  unsupported: "This browser cannot record. Type it below.",
};

/** Records until the second tap, or until the time limit. The audio stays in memory only. */
export function useRecorder(onAudio: (audio: Blob) => void, onProblem: (problem: RecorderProblem) => void) {
  const [state, setState] = useState<"off" | "starting" | "on">("off");
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const cancelled = useRef(false);
  const alive = useRef(true);

  const latest = useRef({ onAudio, onProblem });
  useEffect(() => { latest.current = { onAudio, onProblem }; }); // always answer with the newest screen state

  const release = () => recorder.current?.stream.getTracks().forEach((t) => t.stop());

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      cancelled.current = true;
      if (recorder.current?.state === "recording") recorder.current.stop();
      release();
    };
  }, []);

  useEffect(() => {
    if (state !== "on") return;
    const started = Date.now();
    const timer = setInterval(() => {
      const s = (Date.now() - started) / 1000;
      setSeconds(s);
      if (s >= APP.maxRecordingSeconds && recorder.current?.state === "recording") recorder.current.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [state]);

  const start = useCallback(async () => {
    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) return latest.current.onProblem("unsupported");
    setState("starting");
    setSeconds(0);
    cancelled.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, channelCount: 1 } });
      if (!alive.current) return stream.getTracks().forEach((t) => t.stop());
      const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
      const r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 48_000 });
      const pieces: Blob[] = [];
      const began = Date.now();
      r.ondataavailable = (e) => e.data.size && pieces.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (cancelled.current || !alive.current) return;
        setState("off");
        if (Date.now() - began < 600 || !pieces.length) latest.current.onProblem("short");
        else latest.current.onAudio(new Blob(pieces, { type: r.mimeType || type || "audio/webm" }));
      };
      recorder.current = r;
      r.start();
      setState("on");
    } catch (error) {
      setState("off");
      const name = error instanceof DOMException ? error.name : "";
      latest.current.onProblem(name === "NotFoundError" || name === "NotReadableError" ? "none" : "blocked");
    }
  }, []);

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  return { state, seconds, start, stop };
}
