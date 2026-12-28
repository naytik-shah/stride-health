import { expect, type Page } from "@playwright/test";

let n = 0;
export const freshEmail = () => `person${Date.now()}${n++}@example.com`;
export const PASSWORD = "gym-pass-123";

export const shot = (page: Page, name: string, fullPage = false) => page.screenshot({ path: `screenshots/tmp/${name}.png`, fullPage, caret: "initial" });

export async function createAccount(page: Page, options: { name?: string; protein?: string } = {}) {
  const email = freshEmail();
  await page.goto("/welcome");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/setup/);
  if (options.name) {
    await page.getByLabel("Your name").fill(options.name);
    await page.getByLabel("Protein goal in grams a day").fill(options.protein ?? "120");
    await page.getByRole("button", { name: "Save and start" }).click();
  } else await page.getByRole("button", { name: "Skip for now" }).click();
  await expect(page).toHaveURL(/today/);
  return email;
}

type Reply = object | { status: number; body: object } | "offline";
/** Fakes one of our AI routes for a test. */
export async function fakeAi(page: Page, route: string, reply: Reply | ((body: string) => Reply), delay = 0) {
  await page.unroute(`**/api/ai/${route}`);
  await page.route(`**/api/ai/${route}`, async (r) => {
    if (delay) await new Promise((done) => setTimeout(done, delay));
    const answer = typeof reply === "function" ? reply(r.request().postData() ?? "") : reply;
    if (answer === "offline") return r.abort();
    if ("status" in answer) return r.fulfill({ status: answer.status, json: answer.body });
    return r.fulfill({ json: answer });
  });
}

export const kg = (reps: number | null, weight: number | null) => ({ reps, weight, unit: "kg", bodyweight: false });
export const legPress = { exercises: [{ exerciseId: "leg_press", name: "Leg press", sets: [kg(15, 40), kg(15, 40), kg(15, 40)] }], correctsPrevious: false, unclear: [] };
