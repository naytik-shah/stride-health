// The five AI functions the app may use. Nothing outside this folder knows which company is behind them.
import "server-only";
import { z } from "zod";
import type { Exercise } from "@/lib/logic/workout";
import type { FoodItem } from "@/lib/logic/food";
import { MEAL_PROMPT, PHOTO_PROMPT, workoutMessage, workoutPrompt } from "./prompts";
import { sarvam } from "./sarvam";
import {
  checkMeal, checkWorkout, foodNamesSchema, mealReplySchema, readJson, workoutReplySchema,
  type HeardWorkout, type PreviousEntry,
} from "./schemas";
import type { AiProvider } from "./types";

const provider: AiProvider = sarvam;

/** Wraps every single call to the AI company, so limits and records can never be skipped. */
export type Meter = <T>(kind: string, call: () => Promise<T>) => Promise<T>;

const schemaFor = (schema: z.ZodType) => {
  const json = z.toJSONSchema(schema) as Record<string, unknown>;
  delete json.$schema;
  return json;
};

/** Ask, check strictly, and try one more time if the reply does not fit. */
async function askTwice<T>(meter: Meter, kind: string, ask: () => Promise<string>, check: (reply: string) => T): Promise<T> {
  const attempt = () => meter(kind, async () => check(await ask()));
  try {
    return await attempt();
  } catch (error) {
    const badReply = error instanceof z.ZodError || error instanceof SyntaxError;
    if (!badReply) throw error;
    return attempt();
  }
}

export function transcribe(meter: Meter, audio: Uint8Array, type: string, keyterms: string[]): Promise<string> {
  return meter("transcribe", () => provider.transcribe(audio, type, keyterms));
}

export function parseWorkout(
  meter: Meter,
  input: { text: string; known: Exercise[]; current: { id: string; name: string } | null; previous: PreviousEntry | null },
): Promise<HeardWorkout> {
  const schema = schemaFor(workoutReplySchema);
  return askTwice(meter, "parse-workout",
    () => provider.askForJson(workoutPrompt(input.known), workoutMessage(input.text, input.current, input.previous), "workout", schema),
    (reply) => checkWorkout(reply, input.known));
}

export function parseMeal(meter: Meter, text: string): Promise<FoodItem[]> {
  return askTwice(meter, "parse-meal",
    () => provider.askForJson(MEAL_PROMPT, JSON.stringify({ text }), "meal", schemaFor(mealReplySchema)), checkMeal);
}

export function speak(meter: Meter, text: string, language: "hi" | "en") {
  return meter("speak", () => provider.speak(text, language));
}

export function suggestFoods(meter: Meter, photo: Uint8Array, type: string): Promise<string[]> {
  return askTwice(meter, "suggest-foods", () => provider.askAboutPhoto(PHOTO_PROMPT, photo, type),
    (reply) => foodNamesSchema.parse(readJson(reply)).foods);
}
