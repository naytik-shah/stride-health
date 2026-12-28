// The ONLY file that knows we use Sarvam. To change company, write another file with the same functions.
import "server-only";
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { SarvamAIClient } from "sarvamai";
import type { AiProvider } from "./types";

const env = (name: string, fallback: string) => process.env[name] || fallback;

function client() {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("AI is not set up: SARVAM_API_KEY is empty");
  return new SarvamAIClient({ apiSubscriptionKey: key });
}

// On this Mac we count every call. SARVAM_CALL_CAP (optional) stops everything at that total.
// Only real calls are counted: the key is checked first.
function countCall(kind: string) {
  if (process.env.NODE_ENV === "production") return;
  const file = ".local-data/sarvam-calls.log";
  mkdirSync(".local-data", { recursive: true });
  const used = existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).length : 0;
  const cap = Number(process.env.SARVAM_CALL_CAP || 0);
  if (cap && used >= cap) throw new Error(`Call cap reached (${cap})`);
  appendFileSync(file, `${new Date().toISOString()} ${kind}\n`);
}

const once = (seconds: number) => ({ timeoutInSeconds: seconds, maxRetries: 0 });

export const sarvam: AiProvider = {
  async transcribe(audio, type, keyterms) {
    const sarvamClient = client();
    countCall("transcribe");
    const name = type.includes("mp4") || type.includes("m4a") ? "audio.m4a" : type.includes("wav") ? "audio.wav" : type.includes("ogg") ? "audio.ogg" : type.includes("mpeg") ? "audio.mp3" : "audio.webm";
    const reply = await sarvamClient.speechToText.transcribe(
      {
        file: { data: audio, filename: name, contentType: type.split(";")[0] },
        model: env("SARVAM_STT_MODEL", "saaras:v4") as "saaras:v4",
        mode: "codemix",
        keyterms: keyterms.map((k) => k.slice(0, 64)).slice(0, 50),
      },
      once(20),
    );
    return reply.transcript ?? "";
  },

  async askForJson(system, user, schemaName, schema) {
    const sarvamClient = client();
    countCall(`chat:${schemaName}`);
    const reply = await sarvamClient.chat.completions(
      {
        model: env("SARVAM_CHAT_MODEL", "sarvam-105b") as "sarvam-105b",
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        temperature: 0,
        // null turns thinking off, which makes replies much faster. The package's types leave null out.
        reasoning_effort: null as unknown as undefined,
        max_tokens: 2500,
        response_format: { type: "json_schema", json_schema: { name: schemaName, schema, strict: true } },
      },
      once(20),
    );
    const content = "choices" in reply ? reply.choices[0]?.message?.content : null;
    if (typeof content !== "string" || !content) throw new Error("Empty reply");
    return content;
  },

  async askAboutPhoto(prompt, photo, type) {
    const sarvamClient = client();
    countCall("photo");
    const reply = await sarvamClient.chat.completionsV2(
      {
        model: env("SARVAM_VISION_MODEL", "gemma4") as "gemma4",
        messages: [{ role: "user", content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: `data:${type};base64,${Buffer.from(photo).toString("base64")}` } },
        ] }],
        temperature: 0,
        max_tokens: 400,
      },
      once(25),
    );
    const content = "choices" in reply ? reply.choices[0]?.message?.content : null;
    if (typeof content !== "string" || !content) throw new Error("Empty reply");
    return content;
  },

  async speak(text, language) {
    const sarvamClient = client();
    countCall("speak");
    const reply = await sarvamClient.textToSpeech.convert(
      {
        text,
        language_code: language === "hi" ? "hi-IN" : "en-IN",
        model: env("SARVAM_TTS_MODEL", "bulbul:v4-flash") as "bulbul:v4-flash",
        speaker: (language === "hi" ? "simran_enhi_customer" : "simran_en_customer") as never,
        output_audio_codec: "mp3",
        enable_preprocessing: true,
      },
      once(25),
    );
    const audio = reply.audios?.[0];
    if (!audio) throw new Error("No audio in reply");
    return { bytes: new Uint8Array(Buffer.from(audio, "base64")), type: "audio/mpeg" };
  },
};
