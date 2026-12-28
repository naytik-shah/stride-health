import { APP } from "@/config/app";
import { route } from "@/lib/api";
import { exportEverything } from "@/lib/data";

export const GET = route(async () =>
  new Response(JSON.stringify(await exportEverything(), null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="${APP.name.toLowerCase()}-data.json"`,
      "Cache-Control": "no-store",
    },
  }));
