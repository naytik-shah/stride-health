import type { SupabaseClient } from "@supabase/supabase-js";
import type { Bucket, Db, Files, Match, SelectOptions } from "./types";

const PAGE = 1000; // Supabase sends at most 1000 rows at a time by default.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the Supabase query type changes with every step
function applyMatch(query: any, m: Match) {
  let q = query;
  for (const [c, v] of Object.entries(m.eq ?? {})) q = q.eq(c, v);
  for (const [c, v] of Object.entries(m.gte ?? {})) q = q.gte(c, v);
  for (const [c, v] of Object.entries(m.lt ?? {})) q = q.lt(c, v);
  for (const [c, v] of Object.entries(m.in ?? {})) q = q.in(c, v);
  for (const c of m.isNull ?? []) q = q.is(c, null);
  return q;
}

const hasFilter = (m: Match) => [m.eq, m.gte, m.lt, m.in].some((o) => o && Object.keys(o).length) || Boolean(m.isNull?.length);

export function supabaseDb(client: SupabaseClient): Db {
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };
  return {
    async select<T>(table: string, o: SelectOptions = {}) {
      if (Object.values(o.in ?? {}).some((list) => !list.length)) return [];
      const rows: T[] = [];
      for (let start = 0; ; start += PAGE) {
        const size = o.limit ? Math.min(PAGE, o.limit - start) : PAGE;
        let q = applyMatch(client.from(table).select(o.columns ?? "*"), o);
        for (const [c, d] of o.order ?? []) q = q.order(c, { ascending: d === "asc" });
        const { data, error } = await q.range(start, start + size - 1);
        check(error);
        rows.push(...(data as T[]));
        if (data.length < size || (o.limit && rows.length >= o.limit)) return rows;
      }
    },
    async insert(table, rows) {
      if (!rows.length) return;
      check((await client.from(table).insert(rows)).error);
    },
    async update(table, values, match) {
      if (!hasFilter(match)) throw new Error("Refusing to update without a filter");
      check((await applyMatch(client.from(table).update(values), match)).error);
    },
    async remove(table, match) {
      if (!hasFilter(match)) throw new Error("Refusing to delete without a filter");
      check((await applyMatch(client.from(table).delete(), match)).error);
    },
    async rpc<T>(fn: string, params: Record<string, unknown> = {}) {
      const { data, error } = await client.rpc(fn, params);
      check(error);
      return data as T;
    },
  };
}

export function supabaseFiles(client: SupabaseClient): Files {
  const box = (b: Bucket) => client.storage.from(b);
  return {
    async save(bucket, path, bytes, type) {
      const { error } = await box(bucket).upload(path, bytes, { contentType: type, upsert: true });
      if (error) throw new Error(error.message);
    },
    async exists(bucket, path) {
      const { data } = await box(bucket).exists(path);
      return Boolean(data);
    },
    async link(bucket, path, seconds) {
      const { data } = await box(bucket).createSignedUrl(path, seconds);
      return data?.signedUrl ?? null;
    },
    async remove(bucket, paths) {
      if (!paths.length) return;
      const { error } = await box(bucket).remove(paths);
      if (error) throw new Error(error.message);
    },
    async list(bucket, folder) {
      const names: string[] = [];
      for (let offset = 0; ; offset += PAGE) {
        const { data, error } = await box(bucket).list(folder, { limit: PAGE, offset });
        if (error) throw new Error(error.message);
        names.push(...data.map((f) => `${folder}/${f.name}`));
        if (data.length < PAGE) return names;
      }
    },
  };
}
