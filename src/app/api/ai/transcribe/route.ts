import { transcribe } from "@/lib/ai";
import { mealKeyterms, workoutKeyterms } from "@/lib/ai/keyterms";
import { ApiProblem, meterFor, readUpload, route } from "@/lib/api";
import { listExercises } from "@/lib/data";

export const maxDuration = 30;
const TYPES = /^audio\/(webm|mp4|x-m4a|m4a|aac|mpeg|ogg|wav|x-wav)$|^video\/(webm|mp4)$/;

// Audio in, text out. The recording is never stored.
export const POST = route(async (request, user) => {
  const { file, form } = await readUpload(request, 3 * 1024 * 1024);
  const type = file.type.split(";")[0].toLowerCase();
  if (!TYPES.test(type)) throw new ApiProblem(415, "wrong_type", "This phone's recording type is not supported. Type it instead.");
  let keyterms = mealKeyterms();
  if (form.get("for") !== "meal") {
    const all = await listExercises();
    const first = String(form.get("exercises") ?? "").split(",").slice(0, 40);
    const names = (ids: (id: string) => boolean) => all.filter((e) => ids(e.id)).map((e) => e.name);
    keyterms = workoutKeyterms(first.map((id) => all.find((e) => e.id === id)?.name ?? ""), names((id) => !first.includes(id)));
  }
  const text = (await transcribe(meterFor(user), new Uint8Array(await file.arrayBuffer()), type.replace("video/", "audio/"), keyterms)).trim();
  return Response.json({ text });
});
