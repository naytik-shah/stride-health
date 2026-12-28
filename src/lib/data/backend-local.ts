import "server-only";
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import type { PGlite } from "@electric-sql/pglite";
import { cookies } from "next/headers";
import { localDb, openLocalDatabase } from "./local-db";
import type { Backend, Bucket, Files, SignInResult, User } from "./types";

// LOCAL DEVELOPMENT ONLY. Accounts, data and photos are saved in the .local-data folder on this Mac.
if (process.env.NODE_ENV === "production") throw new Error("The local data version must never run in production");

const ROOT = path.resolve(/* turbopackIgnore: true */ process.env.LOCAL_DATA_DIR || ".local-data");
const COOKIE = "setbolo_local_session";
const hash = (text: string) => createHash("sha256").update(text).digest("hex");

// Kept on globalThis so hot reload does not open the database twice.
const store = globalThis as unknown as { setboloDb?: Promise<PGlite>; setboloSecret?: string };
function database(): Promise<PGlite> {
  store.setboloDb ??= (async () => {
    await mkdir(ROOT, { recursive: true });
    return openLocalDatabase(path.join(ROOT, "database"));
  })().catch((error) => {
    store.setboloDb = undefined;
    throw error;
  });
  return store.setboloDb;
}

const secret = () => (store.setboloSecret ??= randomBytes(32).toString("hex"));
const signature = (bucket: string, file: string, expires: number) =>
  createHmac("sha256", secret()).update(`${bucket}/${file}/${expires}`).digest("hex");

function filePath(bucket: string, file: string) {
  const base = path.join(ROOT, "files", bucket);
  const full = path.resolve(base, file);
  if (!full.startsWith(base + path.sep)) throw new Error("Bad file path");
  return full;
}

/** Used by the local file route: gives the file only if the link is real and has not expired. */
export async function readLocalFile(bucket: string, file: string, expires: number, given: string) {
  const good = Buffer.from(signature(bucket, file, expires));
  const got = Buffer.from(given);
  if (good.length !== got.length || !timingSafeEqual(good, got) || expires < Date.now()) return null;
  return readFile(filePath(bucket, file)).catch(() => null);
}

function localFiles(owner: string | null): Files {
  const check = (file: string) => {
    if (owner && !file.startsWith(`${owner}/`)) throw new Error("Not your file");
  };
  return {
    async save(bucket, file, bytes) {
      check(file);
      const full = filePath(bucket, file);
      await mkdir(path.dirname(full), { recursive: true });
      await writeFile(full, bytes);
    },
    async exists(bucket, file) {
      check(file);
      return stat(filePath(bucket, file)).then(() => true, () => false);
    },
    async link(bucket, file, seconds) {
      check(file);
      const expires = Date.now() + seconds * 1000;
      const q = new URLSearchParams({ b: bucket, f: file, e: String(expires), s: signature(bucket, file, expires) });
      return `/api/local-file?${q}`;
    },
    async remove(bucket, files) {
      for (const file of files) {
        check(file);
        await rm(filePath(bucket, file), { force: true });
      }
    },
    async list(bucket: Bucket, folder: string) {
      check(`${folder}/`);
      const names = await readdir(filePath(bucket, folder)).catch(() => [] as string[]);
      return names.map((n) => `${folder}/${n}`);
    },
  };
}

interface UserRow { id: string; email: string | null; encrypted_password: string | null; is_anonymous: boolean }
const toUser = (row: UserRow): User => ({ id: row.id, email: row.email, isSample: row.is_anonymous });

async function startSession(row: UserRow): Promise<SignInResult> {
  const token = randomBytes(32).toString("hex");
  await (await database()).query("insert into local_dev.sessions (token_hash, user_id) values ($1, $2)", [hash(token), row.id]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return { ok: true, user: toUser(row) };
}

export const localBackend: Backend = {
  kind: "local",
  auth: {
    async currentUser() {
      const token = (await cookies()).get(COOKIE)?.value;
      if (!token) return null;
      const { rows } = await (await database()).query<UserRow>(
        "select u.* from local_dev.sessions s join auth.users u on u.id = s.user_id where s.token_hash = $1", [hash(token)]);
      return rows[0] ? toUser(rows[0]) : null;
    },
    async signUp(email, password) {
      const salt = randomBytes(16).toString("hex");
      const stored = `${salt}:${scryptSync(password, salt, 32).toString("hex")}`;
      const { rows } = await (await database()).query<UserRow>(
        "insert into auth.users (email, encrypted_password) values ($1, $2) on conflict (email) do nothing returning *", [email.toLowerCase(), stored]);
      if (!rows[0]) return { ok: false, message: "This email already has an account. Sign in instead." };
      return startSession(rows[0]);
    },
    async signIn(email, password) {
      const { rows } = await (await database()).query<UserRow>("select * from auth.users where email = $1", [email.toLowerCase()]);
      const [salt, stored] = (rows[0]?.encrypted_password ?? "x:00").split(":");
      const given = scryptSync(password, salt, 32);
      const right = Buffer.from(stored, "hex");
      if (!rows[0] || right.length !== given.length || !timingSafeEqual(right, given))
        return { ok: false, message: "Email or password is not right. Check both and try again." };
      return startSession(rows[0]);
    },
    async startSample() {
      const { rows } = await (await database()).query<UserRow>("insert into auth.users (is_anonymous) values (true) returning *");
      return startSession(rows[0]);
    },
    async signOut() {
      const jar = await cookies();
      const token = jar.get(COOKIE)?.value;
      if (token) await (await database()).query("delete from local_dev.sessions where token_hash = $1", [hash(token)]);
      jar.delete(COOKIE);
    },
    async deleteAccount(userId) {
      await (await database()).query("delete from auth.users where id = $1", [userId]);
    },
  },
  async db(user) {
    return localDb(await database(), { userId: user.id });
  },
  async files(user) {
    return localFiles(user.id);
  },
  serverDb: () => {
    const open = database().then((pg) => localDb(pg, "service"));
    open.catch(() => {});
    return {
      select: async (...a) => (await open).select(...a),
      insert: async (...a) => (await open).insert(...a),
      update: async (...a) => (await open).update(...a),
      remove: async (...a) => (await open).remove(...a),
      rpc: async (...a) => (await open).rpc(...a),
    };
  },
  serverFiles: () => localFiles(null),
};
