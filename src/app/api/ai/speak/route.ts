import { createHash } from "node:crypto";
import { z } from "zod";
import { speak } from "@/lib/ai";
import { ApiProblem, meterFor, readBody, route } from "@/lib/api";
import { getDay, getProfile, saveAudio, savedAudio, today } from "@/lib/data";
import { spokenSummary } from "@/lib/logic/summary";

export const maxDuration = 45;
const body = z.object({ language: z.enum(["hi", "en"]) });

// The server writes the text itself, so this can only ever read out the user's own day.
export const POST = route(async (request, user) => {
  const input = body.safeParse(await readBody(request, 1_000));
  if (!input.success) throw new ApiProblem(400, "bad_request", "Choose Hindi or English.");
  const { language } = input.data;
  const [profile, { day }] = await Promise.all([getProfile(), today()]);
  const text = spokenSummary({ name: profile.name, proteinGoal: profile.protein_goal }, await getDay(day), language);
  const key = createHash("sha256").update(`${language}|${process.env.SARVAM_TTS_MODEL ?? ""}|${text}`).digest("hex").slice(0, 40);
  const old = await savedAudio(key);
  if (old) return Response.json({ url: old, text });
  const { bytes, type } = await speak(meterFor(user), text, language);
  const url = await saveAudio(key, bytes, type);
  if (!url) throw new Error("Audio was not saved");
  return Response.json({ url, text });
});
