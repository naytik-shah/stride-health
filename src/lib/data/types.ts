// The small set of building blocks that both versions (Supabase and local) must provide.
// Everything else in the app is written once, on top of these.

export type Value = string | number | boolean | null | string[];
export type Row = Record<string, unknown>;

export interface Match {
  eq?: Record<string, string | number | boolean>;
  gte?: Record<string, string>;
  lt?: Record<string, string>;
  in?: Record<string, string[]>;
  isNull?: string[];
}

export interface SelectOptions extends Match {
  columns?: string;
  order?: [column: string, direction: "asc" | "desc"][];
  limit?: number;
}

export interface Db {
  select<T>(table: string, options?: SelectOptions): Promise<T[]>;
  insert(table: string, rows: Row[]): Promise<void>;
  update(table: string, values: Record<string, Value>, match: Match): Promise<void>;
  remove(table: string, match: Match): Promise<void>;
  rpc<T>(fn: string, params?: Record<string, unknown>): Promise<T>;
}

export type Bucket = "meal-photos" | "summary-audio";

export interface Files {
  save(bucket: Bucket, path: string, bytes: Uint8Array, type: string): Promise<void>;
  exists(bucket: Bucket, path: string): Promise<boolean>;
  /** A link that stops working after `seconds`. */
  link(bucket: Bucket, path: string, seconds: number): Promise<string | null>;
  remove(bucket: Bucket, paths: string[]): Promise<void>;
  list(bucket: Bucket, folder: string): Promise<string[]>;
}

export interface User {
  id: string;
  email: string | null;
  isSample: boolean;
}

export type SignInResult = { ok: true; user: User } | { ok: false; message: string };

export interface Auth {
  currentUser(): Promise<User | null>;
  signUp(email: string, password: string): Promise<SignInResult>;
  signIn(email: string, password: string): Promise<SignInResult>;
  startSample(): Promise<SignInResult>;
  signOut(): Promise<void>;
  /** Removes the account itself. All rows go with it. */
  deleteAccount(userId: string): Promise<void>;
}

export interface Backend {
  kind: "supabase" | "local";
  auth: Auth;
  /** Acts as the signed-in person. Security rules apply. */
  db(user: User): Promise<Db>;
  files(user: User): Promise<Files>;
  /** Acts as the server. Only for AI limits, trainer links and deleting an account. */
  serverDb(): Db;
  serverFiles(): Files;
}
