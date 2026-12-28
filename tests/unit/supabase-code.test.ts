// Runs our Supabase code against a stand-in for the internet, to check what it asks for and how it handles answers.
// This does NOT replace trying it with a real Supabase project.
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { noLiveUpdates } from "@/lib/data/supabase-options";
import { supabaseDb, supabaseFiles } from "@/lib/data/supabase-db";

type Call = { method: string; path: string; query: URLSearchParams; body: string };
function fake(answer: (call: Call) => { status?: number; body: unknown }) {
  const calls: Call[] = [];
  const client = createClient("https://example.supabase.co", "anon-key", {
    realtime: noLiveUpdates,
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input instanceof Request ? input.url : input));
        const call = { method: init?.method ?? "GET", path: url.pathname, query: url.searchParams, body: String(init?.body ?? "") };
        calls.push(call);
        const { status = 200, body } = answer(call);
        return new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
      },
    },
  });
  return { client, calls };
}

describe("Supabase code against a stand-in", () => {
  it("asks for the right rows and reads past the 1000 row page limit", async () => {
    const { client, calls } = fake(({ query }) => ({ body: Array.from({ length: query.get("offset") === "0" ? 1000 : 3 }, (_, i) => ({ id: i })) }));
    const rows = await supabaseDb(client).select("meals", { columns: "id", eq: { user_id: "me" }, gte: { eaten_at: "2026-12-28T18:30:00.000Z" }, lt: { eaten_at: "2026-12-29T18:30:00.000Z" }, order: [["eaten_at", "asc"], ["id", "asc"]] });
    expect(rows).toHaveLength(1003);
    expect(calls.map((c) => c.query.get("offset"))).toEqual(["0", "1000"]);
    expect(calls[0].path).toBe("/rest/v1/meals");
    expect(calls[0].query.get("user_id")).toBe("eq.me");
    expect(calls[0].query.getAll("eaten_at")).toEqual(["gte.2026-12-28T18:30:00.000Z", "lt.2026-12-29T18:30:00.000Z"]);
    expect(calls[0].query.get("order")).toBe("eaten_at.asc,id.asc");
  });
  it("stops at a limit, and an empty list asks nothing", async () => {
    const { client, calls } = fake(() => ({ body: [{ id: 1 }, { id: 2 }] }));
    expect(await supabaseDb(client).select("group_events", { limit: 2 })).toHaveLength(2);
    expect(await supabaseDb(client).select("meal_items", { in: { meal_id: [] } })).toEqual([]);
    expect(calls).toHaveLength(1);
  });
  it("only updates and deletes with a filter", async () => {
    const { client, calls } = fake(() => ({ status: 204, body: null }));
    const db = supabaseDb(client);
    await expect(db.remove("meals", {})).rejects.toThrow("without a filter");
    await expect(db.update("profiles", { name: "x" }, { eq: {} })).rejects.toThrow("without a filter");
    await db.update("share_links", { stopped_at: "now" }, { eq: { user_id: "me" }, isNull: ["stopped_at"] });
    expect(calls).toHaveLength(1);
    expect(calls[0].method).toBe("PATCH");
    expect(calls[0].query.get("stopped_at")).toBe("is.null");
  });
  it("passes function errors on, so a wrong group code gets its own message", async () => {
    const { client } = fake(() => ({ status: 400, body: { message: "group_not_found", code: "P0001" } }));
    await expect(supabaseDb(client).rpc("join_group", { p_code: "X" })).rejects.toThrow("group_not_found");
  });
  it("saves photos to the private bucket and shows them with signed links only", async () => {
    const { client, calls } = fake(({ path }) => ({ body: path.includes("/sign/") ? { signedURL: "/object/sign/meal-photos/me/1.jpg?token=t" } : { Key: "k", Id: "i" } }));
    const files = supabaseFiles(client);
    await files.save("meal-photos", "me/1.jpg", new Uint8Array([1]), "image/jpeg");
    expect(await files.link("meal-photos", "me/1.jpg", 600)).toContain("token=t");
    expect(calls.map((c) => c.path)).toEqual(["/storage/v1/object/meal-photos/me/1.jpg", "/storage/v1/object/sign/meal-photos/me/1.jpg"]);
  });
});
