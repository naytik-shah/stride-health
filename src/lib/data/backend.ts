import "server-only";
import type { Backend } from "./types";

const SUPABASE_KEYS = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY"] as const;

export class NotSetUp extends Error {
  constructor(readonly missing: string[]) {
    super(`The app is not set up. Missing: ${missing.join(", ")}`);
    this.name = "NotSetUp";
  }
}

/** Supabase when its keys exist. The local version only while developing on a computer. */
export async function getBackend(): Promise<Backend> {
  const missing = SUPABASE_KEYS.filter((k) => !process.env[k]);
  if (!missing.length) return (await import("./backend-supabase")).supabaseBackend;
  // Some keys but not all is a mistake worth showing, not something to hide by saving data in the wrong place.
  if (missing.length < SUPABASE_KEYS.length) throw new NotSetUp([...missing]);
  if (process.env.NODE_ENV !== "production") return (await import("./backend-local")).localBackend;
  throw new NotSetUp([...missing]);
}
