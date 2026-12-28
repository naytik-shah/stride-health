import { z } from "zod";
import { ApiProblem, photoType, readUpload, route } from "@/lib/api";
import { savePhoto } from "@/lib/data";

export const POST = route(async (request) => {
  const { file, form } = await readUpload(request, 1024 * 1024);
  const id = z.uuid().safeParse(form.get("id"));
  if (!id.success) throw new ApiProblem(400, "bad_request", "The photo did not arrive. Try again.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = photoType(bytes);
  if (!type) throw new ApiProblem(415, "wrong_type", "That file is not a photo. Choose a JPG or PNG.");
  return Response.json({ path: await savePhoto(id.data, bytes, type) });
});
