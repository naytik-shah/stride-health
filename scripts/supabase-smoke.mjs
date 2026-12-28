// Runs the PRODUCTION build in Supabase mode against a tiny stand-in server on this Mac.
// It proves sign-up, cookies, pages and saves go through our Supabase code. It does not prove a real project is set up right.
import { chromium, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";

const user = { id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", aud: "authenticated", role: "authenticated", email: "asha@example.com", is_anonymous: false, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const session = { access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: user.id, exp, role: "authenticated" })}.${b64("x")}`, token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token: "r", user };
const profile = { id: user.id, name: "", trainer_name: "", protein_goal: null, calorie_goal: null, supplements_on: false, time_zone: "Asia/Kolkata", setup_done: false };
const meals = [], asked = [];
const fake = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => {
    const url = new URL(req.url, "http://x");
    asked.push(`${req.method} ${url.pathname}`);
    const send = (status, data) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(data === undefined ? "" : JSON.stringify(data)); };
    if (url.pathname === "/auth/v1/signup") return send(200, session);
    if (url.pathname === "/auth/v1/token") return send(400, { code: "invalid_credentials", error_code: "invalid_credentials", msg: "Invalid login credentials" });
    if (url.pathname === "/auth/v1/user") return req.headers.authorization === `Bearer ${session.access_token}` ? send(200, user) : send(401, { msg: "bad" });
    if (url.pathname === "/auth/v1/logout") return send(204);
    if (url.pathname === "/rest/v1/profiles") { if (req.method === "PATCH") { Object.assign(profile, JSON.parse(body)); return send(204); } return send(200, [profile]); }
    if (url.pathname === "/rest/v1/rpc/save_meal") { meals.push(JSON.parse(body).p); return send(200, meals.at(-1).id); }
    if (url.pathname === "/rest/v1/rpc/last_sets") return send(200, {});
    if (url.pathname === "/rest/v1/meals") return send(200, meals.map(({ id, eaten_at, kind, photo_path, note }) => ({ id, eaten_at, kind, photo_path, note })));
    if (url.pathname === "/rest/v1/meal_items") return send(200, meals.flatMap((m) => m.items.map((i) => ({ meal_id: m.id, ...i }))));
    return send(200, []);
  });
}).listen(3999);
const env = { ...process.env, NEXT_DIST_DIR: ".next-smoke", NEXT_PUBLIC_SUPABASE_URL: "http://localhost:3999", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_SERVICE_ROLE_KEY: "service", SARVAM_API_KEY: "" };
let app, browser;
try {
  execFileSync("npx", ["next", "build"], { env, stdio: ["ignore", "ignore", "inherit"] });
  app = spawn("npx", ["next", "start", "-p", "3160"], { env, detached: true, stdio: ["ignore", "ignore", "inherit"] });
  await new Promise((r) => setTimeout(r, 3000));
  browser = await chromium.launch();
  const page = await browser.newPage({ baseURL: "http://localhost:3160", viewport: { width: 390, height: 844 } });
  await page.goto("/today");
  await expect(page).toHaveURL(/welcome/);
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password").fill("gym-pass-123");
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Email or password is not right.")).toBeVisible();
  await page.getByRole("button", { name: /Create|new/i }).last().click();
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Protein goal in grams a day").fill("120");
  await page.getByRole("button", { name: "Save and start" }).click();
  await expect(page).toHaveURL(/today/);
  await page.goto("/food");
  await page.getByRole("button", { name: "Add a food by hand" }).click();
  await page.getByLabel("Food name").fill("Paneer");
  await page.getByLabel(/, protein in grams/).fill("20");
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByText(/ saved/)).toBeVisible();
  for (const [path, words] of [["/today", "left today"], ["/workout", "Your routines"], ["/history", "This week"], ["/settings", "Friend group"], ["/food", "Eat it again"]]) {
    await page.goto(path);
    await expect(page.getByText(words).first()).toBeVisible();
  }
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/welcome/);
  console.log("ok: Supabase mode works in the production build against the stand-in.", new Set(asked).size, "different requests seen");
} catch (error) {
  console.log("FAILED:", String(error).slice(0, 1500), "\nlast requests:", asked.slice(-8));
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (app) process.kill(-app.pid);
  fake.close();
  fake.closeAllConnections();
}
