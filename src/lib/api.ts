// Shared checks for every /api route: signed in, same website, sensible errors.
import "server-only";
import { claimAiCall, currentUser, finishAiCall, type User } from "@/lib/data";
import { NotSetUp } from "@/lib/data/backend";
import type { Meter } from "@/lib/ai";

export class ApiProblem extends Error {
  constructor(readonly status: number, readonly code: string, message: string) {
    super(message);
  }
}

export const LIMIT_MESSAGE = {
  user: "You have used today's voice and AI help. You can still type everything by hand.",
  app: "Voice and AI help is busy for today. You can still type everything by hand.",
};

/** Refuses requests sent by other websites. */
function sameSite(request: Request) {
  const site = request.headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = request.headers.get("origin");
  return !origin || new URL(origin).host === request.headers.get("host");
}

export function route(work: (request: Request, user: User) => Promise<Response>) {
  return async (request: Request) => {
    try {
      if (!sameSite(request)) throw new ApiProblem(403, "forbidden", "This request was refused.");
      const user = await currentUser();
      if (!user) throw new ApiProblem(401, "signed_out", "Please sign in again.");
      return await work(request, user);
    } catch (error) {
      if (error instanceof ApiProblem) return Response.json({ code: error.code, message: error.message }, { status: error.status });
      // Only the kind of error is written down. Never what the person said, and never a key.
      console.error("API error:", request.method, new URL(request.url).pathname, error instanceof Error ? `${error.name}: ${error.message.slice(0, 200)}` : "unknown");
      if (error instanceof NotSetUp) return Response.json({ code: "not_set_up", message: "The app is not set up yet." }, { status: 503 });
      return Response.json({ code: "failed", message: "That did not work. Try again, or type it by hand." }, { status: 502 });
    }
  };
}

/** Counts, limits and records every AI call. */
export function meterFor(user: User): Meter {
  return async (kind, call) => {
    const claim = await claimAiCall(user, kind);
    if ("blocked" in claim) throw new ApiProblem(429, "limit", LIMIT_MESSAGE[claim.blocked]);
    let ok = false;
    try {
      const result = await call();
      ok = true;
      return result;
    } finally {
      await finishAiCall(claim.id, ok).catch(() => {});
    }
  };
}

export async function readBody(request: Request, maxBytes: number): Promise<unknown> {
  const text = await request.text();
  if (text.length > maxBytes) throw new ApiProblem(413, "too_big", "That is too long. Try a shorter one.");
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiProblem(400, "bad_request", "Something was missing. Try again.");
  }
}

export async function readUpload(request: Request, maxBytes: number): Promise<{ file: File; form: FormData }> {
  const tooBig = () => new ApiProblem(413, "too_big", "That file is too big. Try a smaller one.");
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes + 20_000) throw tooBig();
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File) || !file.size) throw new ApiProblem(400, "bad_request", "The file did not arrive. Try again.");
  if (file.size > maxBytes) throw tooBig();
  return { file, form };
}

/** Looks at the first bytes, because the type a browser sends can be wrong. */
export function photoType(b: Uint8Array): "image/jpeg" | "image/png" | "image/webp" | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  const word = (from: number) => String.fromCharCode(...b.slice(from, from + 4));
  if (word(0) === "RIFF" && word(8) === "WEBP") return "image/webp";
  return null;
}
