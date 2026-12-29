import { z } from "zod";
import { parseMeal } from "@/lib/ai";
import { ApiProblem, meterFor, readBody, route } from "@/lib/api";
import { foodMemory } from "@/lib/data";
import { applyMemory, mealFromMemory } from "@/lib/logic/food";
import { fillMissing, fromTable } from "@/lib/logic/food-table";

export const maxDuration = 45;
const body = z.object({ text: z.string().trim().min(1).max(600) });

export const POST = route(async (request, user) => {
  const input = body.safeParse(await readBody(request, 5_000));
  if (!input.success) throw new ApiProblem(400, "bad_request", "Write or say a little less, then try again.");
  const memory = await foodMemory();
  // Foods the user has already corrected do not need the AI at all.
  const known = mealFromMemory(input.data.text, memory);
  if (known) return Response.json({ items: known.map(fillMissing) });
  return Response.json({ items: applyMemory((await parseMeal(meterFor(user), input.data.text)).map(fromTable), memory) });
});
