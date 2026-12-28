// PHOTO SUGGESTIONS (B6). Off unless PHOTO_SUGGESTIONS=on, because the PRD asks for a test on 10 real meals first.
import { suggestFoods } from "@/lib/ai";
import { ApiProblem, meterFor, photoType, readUpload, route } from "@/lib/api";

export const maxDuration = 60;

export const POST = route(async (request, user) => {
  if (process.env.PHOTO_SUGGESTIONS !== "on") throw new ApiProblem(404, "off", "Photo suggestions are turned off.");
  const { file } = await readUpload(request, 1024 * 1024);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = photoType(bytes);
  if (!type) throw new ApiProblem(415, "wrong_type", "That file is not a photo. Choose a JPG or PNG.");
  const names = await suggestFoods(meterFor(user), bytes, type);
  return Response.json({ foods: [...new Set(names)] });
});
