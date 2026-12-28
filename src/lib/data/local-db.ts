import "server-only";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { PGlite, type Transaction } from "@electric-sql/pglite";
import type { Db, Match, SelectOptions } from "./types";

// A real Postgres database that lives in a folder on this Mac.
// It runs the SAME migration files as Supabase, including the security rules.

const SQL_FOLDER = path.join(/* turbopackIgnore: true */ process.cwd(), "supabase");

export async function openLocalDatabase(folder?: string): Promise<PGlite> {
  const pg = folder ? new PGlite(folder) : new PGlite();
  await pg.waitReady;
  await pg.exec("create table if not exists public._local_migrations (name text primary key)");
  const done = new Set((await pg.query<{ name: string }>("select name from public._local_migrations")).rows.map((r) => r.name));
  const files = [
    path.join("local", "supabase-stand-in.sql"),
    ...(await readdir(path.join(SQL_FOLDER, "migrations"))).filter((f) => f.endsWith(".sql")).sort().map((f) => path.join("migrations", f)),
  ];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(SQL_FOLDER, file), "utf8");
    await pg.transaction(async (tx) => {
      await tx.exec(sql);
      await tx.query("insert into public._local_migrations values ($1)", [file]);
    });
  }
  return pg;
}

const name = (value: string) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(value)) throw new Error("Bad name in query");
  return `"${value}"`;
};
const columnList = (value: string) => (value === "*" ? "*" : value.split(",").map((c) => name(c.trim())).join(", "));

function where(match: Match, args: unknown[]) {
  const parts: string[] = [];
  const add = (column: string, op: string, value: unknown) => {
    args.push(value);
    parts.push(`${name(column)} ${op} $${args.length}`);
  };
  for (const [c, v] of Object.entries(match.eq ?? {})) add(c, "=", v);
  for (const [c, v] of Object.entries(match.gte ?? {})) add(c, ">=", v);
  for (const [c, v] of Object.entries(match.lt ?? {})) add(c, "<", v);
  for (const [c, v] of Object.entries(match.in ?? {})) {
    if (!v.length) parts.push("false");
    else {
      const marks = v.map((item) => `$${args.push(item)}`);
      parts.push(`${name(c)} in (${marks.join(", ")})`);
    }
  }
  for (const c of match.isNull ?? []) parts.push(`${name(c)} is null`);
  return parts.length ? ` where ${parts.join(" and ")}` : "";
}

/** Runs every query as the given person, so row-level security applies exactly as on Supabase. */
export function localDb(pg: PGlite, who: { userId: string } | "service"): Db {
  const run = <T>(work: (tx: Transaction) => Promise<T>) =>
    pg.transaction(async (tx) => {
      if (who === "service") await tx.exec("set local role service_role");
      else {
        await tx.query("select set_config('request.user_id', $1, true)", [who.userId]);
        await tx.exec("set local role authenticated");
      }
      return work(tx);
    });

  return {
    select: <T>(table: string, o: SelectOptions = {}) =>
      run(async (tx) => {
        const args: unknown[] = [];
        let sql = `select ${columnList(o.columns ?? "*")} from public.${name(table)}${where(o, args)}`;
        if (o.order?.length) sql += ` order by ${o.order.map(([c, d]) => `${name(c)} ${d === "desc" ? "desc" : "asc"}`).join(", ")}`;
        if (o.limit) sql += ` limit ${Math.floor(o.limit)}`;
        // json_agg gives dates and numbers in the same shape as Supabase.
        const out = await tx.query<{ rows: T[] }>(`select coalesce(json_agg(t), '[]') as rows from (${sql}) t`, args);
        return out.rows[0].rows;
      }),
    insert: (table, rows) =>
      run(async (tx) => {
        if (!rows.length) return;
        const columns = Object.keys(rows[0]);
        const list = columns.map(name).join(", ");
        await tx.query(
          `insert into public.${name(table)} (${list}) select ${list} from json_populate_recordset(null::public.${name(table)}, $1::json)`,
          [JSON.stringify(rows)],
        );
      }),
    update: (table, values, match) =>
      run(async (tx) => {
        const args: unknown[] = [];
        const sets = Object.entries(values).map(([c, v]) => `${name(c)} = $${args.push(v)}`);
        const filter = where(match, args);
        if (!filter) throw new Error("Refusing to update without a filter");
        await tx.query(`update public.${name(table)} set ${sets.join(", ")}${filter}`, args);
      }),
    remove: (table, match) =>
      run(async (tx) => {
        const args: unknown[] = [];
        const filter = where(match, args);
        if (!filter) throw new Error("Refusing to delete without a filter");
        await tx.query(`delete from public.${name(table)}${filter}`, args);
      }),
    rpc: <T>(fn: string, params: Record<string, unknown> = {}) =>
      run(async (tx) => {
        const args: unknown[] = [];
        const list = Object.entries(params).map(
          ([k, v]) => `${name(k)} => $${args.push(v !== null && typeof v === "object" ? JSON.stringify(v) : v)}`,
        );
        const out = await tx.query<{ out: T }>(`select to_json(public.${name(fn)}(${list.join(", ")})) as out`, args);
        return out.rows[0].out;
      }),
  };
}
