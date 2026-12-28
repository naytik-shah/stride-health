// Shows photos and audio in the LOCAL version only. With Supabase, its own short-lived links are used.
export async function GET(request: Request) {
  if (process.env.NODE_ENV !== "production") {
    const { readLocalFile } = await import("@/lib/data/backend-local");
    const q = new URL(request.url).searchParams;
    const bytes = await readLocalFile(q.get("b") ?? "", q.get("f") ?? "", Number(q.get("e")), q.get("s") ?? "");
    if (bytes) {
      const type = { mp3: "audio/mpeg", png: "image/png", webp: "image/webp", jpg: "image/jpeg" }[(q.get("f") ?? "").split(".").pop() ?? ""];
      return new Response(new Uint8Array(bytes), { headers: { "Content-Type": type ?? "application/octet-stream", "Cache-Control": "private, max-age=600" } });
    }
  }
  return new Response("Not found", { status: 404 });
}
