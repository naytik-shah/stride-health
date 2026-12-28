import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { cache } from "react";
import { noLiveUpdates } from "./supabase-options";
import { supabaseDb, supabaseFiles } from "./supabase-db";
import type { Backend, SignInResult, User } from "./types";

const url = () => process.env.NEXT_PUBLIC_SUPABASE_URL!;

/** Acts as the signed-in person, using their cookie. Row-level security applies. */
const personClient = cache(async (): Promise<SupabaseClient> => {
  const jar = await cookies();
  return createServerClient(url(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    realtime: noLiveUpdates,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) jar.set(name, value, options);
        } catch {
          // Pages cannot set cookies. src/proxy.ts refreshes the session instead.
        }
      },
    },
  });
});

/** Acts as the server and skips security rules. Never import this in browser code. */
const serverClient = () =>
  createClient(url(), process.env.SUPABASE_SERVICE_ROLE_KEY!, { realtime: noLiveUpdates, auth: { persistSession: false, autoRefreshToken: false } });

type SupabaseUser = { id: string; email?: string; is_anonymous?: boolean };
const toUser = (u: SupabaseUser): User => ({ id: u.id, email: u.email || null, isSample: Boolean(u.is_anonymous) });

function friendly(message: string, code?: string): string {
  const m = `${code ?? ""} ${message}`.toLowerCase();
  if (m.includes("invalid_credentials") || m.includes("invalid login")) return "Email or password is not right. Check both and try again.";
  if (m.includes("already")) return "This email already has an account. Sign in instead.";
  if (m.includes("rate") || m.includes("too many")) return "Too many tries right now. Wait a minute and try again.";
  if (m.includes("weak_password") || m.includes("password")) return "Choose a stronger password, with at least 8 characters.";
  if (m.includes("anonymous")) return "Sample accounts are turned off. Create your own account instead.";
  if (m.includes("email")) return "Check the email address and try again.";
  return "Could not sign in just now. Check your internet and try again.";
}

export const supabaseBackend: Backend = {
  kind: "supabase",
  auth: {
    currentUser: cache(async () => {
      const { data } = await (await personClient()).auth.getUser();
      return data.user ? toUser(data.user) : null;
    }),
    async signUp(email, password): Promise<SignInResult> {
      const { data, error } = await (await personClient()).auth.signUp({ email, password });
      if (error) return { ok: false, message: friendly(error.message, error.code) };
      if (!data.session || !data.user)
        return { ok: false, message: "Open the link we sent to your email, then sign in here. If you already have an account, just sign in." };
      return { ok: true, user: toUser(data.user) };
    },
    async signIn(email, password) {
      const { data, error } = await (await personClient()).auth.signInWithPassword({ email, password });
      return error ? { ok: false, message: friendly(error.message, error.code) } : { ok: true, user: toUser(data.user) };
    },
    async startSample() {
      const { data, error } = await (await personClient()).auth.signInAnonymously();
      if (error || !data.user) return { ok: false, message: friendly(error?.message ?? "", error?.code) };
      return { ok: true, user: toUser(data.user) };
    },
    async signOut() {
      await (await personClient()).auth.signOut({ scope: "local" });
    },
    async deleteAccount(userId) {
      const { error } = await serverClient().auth.admin.deleteUser(userId);
      if (error) throw new Error(error.message);
    },
  },
  db: async () => supabaseDb(await personClient()),
  files: async () => supabaseFiles(await personClient()),
  serverDb: () => supabaseDb(serverClient()),
  serverFiles: () => supabaseFiles(serverClient()),
};
