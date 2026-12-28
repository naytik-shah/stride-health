import { z } from "zod";
import { parseWorkout } from "@/lib/ai";
import { ApiProblem, meterFor, readBody, route } from "@/lib/api";
import { listExercises } from "@/lib/data";

export const maxDuration = 45;
const body = z.object({
  text: z.string().trim().min(1).max(600),
  current: z.string().max(80).nullable(),
  previous: z.object({
    exerciseId: z.string().max(80).nullable(),
    name: z.string().max(60),
    sets: z.array(z.object({ reps: z.number().nullable(), weight: z.number().nullable(), unit: z.enum(["kg", "lb"]), bodyweight: z.boolean() })).max(30),
  }).nullable(),
});

export const POST = route(async (request, user) => {
  const input = body.safeParse(await readBody(request, 10_000));
  if (!input.success) throw new ApiProblem(400, "bad_request", "Write or say a little less, then try again.");
  const known = await listExercises();
  const current = known.find((e) => e.id === input.data.current);
  const heard = await parseWorkout(meterFor(user), {
    text: input.data.text, known, current: current ? { id: current.id, name: current.name } : null, previous: input.data.previous,
  });
  return Response.json(heard);
});
