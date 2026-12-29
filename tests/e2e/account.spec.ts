import { expect, test } from "@playwright/test";
import { createAccount, freshEmail, PASSWORD, shot } from "./helpers";

test("sign-in: wrong input, sign out, sign in again, private pages stay private", async ({ page }) => {
  await page.goto("/settings");
  await expect(page).toHaveURL(/welcome/);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Check the email address.")).toBeVisible();
  await page.getByLabel("Email").fill(freshEmail());
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Use at least 8 characters")).toBeVisible();
  await shot(page, "40-welcome-error", true);

  const email = await createAccount(page, { name: "Asha" });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/welcome/);
  await page.goto("/today");
  await expect(page).toHaveURL(/welcome/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("This email already has an account.")).toBeVisible();
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Email or password is not right.")).toBeVisible();
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/today/);

  // Settings check their input, and deleting removes the account.
  await page.goto("/settings");
  await page.getByLabel("Protein goal in grams a day").fill("9999");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Protein goal should be between 1 and 500 grams.")).toBeVisible();
  await page.getByLabel("Protein goal in grams a day").fill("140");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete my account and data" }).click();
  await expect(page.getByRole("button", { name: "Delete everything" })).toBeDisabled();
  await page.getByLabel("Type DELETE to confirm").fill("delete");
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page).toHaveURL(/welcome/);
  await page.getByRole("button", { name: "I already have an account" }).click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByText("Email or password is not right.")).toBeVisible();
});

test("sample account: two weeks of data, always labelled, separate for every visitor", async ({ page, browser }) => {
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Explore with a sample account" }).click();
  await expect(page).toHaveURL(/today/);
  await expect(page.getByText("Sample data")).toBeVisible();
  await expect(page.getByLabel("Protein today")).toBeVisible();
  await shot(page, "41-sample-today", true);
  await page.goto("/history");
  await expect(page.getByText("Sample data")).toBeVisible();
  await shot(page, "42-sample-history", true);
  await page.goto("/workout");
  await shot(page, "43-sample-workout", true);
  await page.getByRole("button", { name: "Start Leg day" }).click();
  await expect(page.getByText(/Last time/)).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Weight", exact: true })).not.toHaveValue("");

  const other = await (await browser.newContext()).newPage();
  await other.goto("http://localhost:3100/welcome");
  await other.getByRole("button", { name: "Explore with a sample account" }).click();
  await expect(other).toHaveURL(/today/);
  const ids = async (p: typeof page) => ((await (await p.request.get("/api/export", { headers: { "sec-fetch-site": "same-origin" } })).json()).meals as { id: string }[]).map((m) => m.id);
  const [mine, theirs] = [await ids(page), await ids(other)];
  expect(mine.length).toBeGreaterThan(35);
  expect(mine.some((id) => theirs.includes(id))).toBe(false);

  await page.getByRole("button", { name: "Create your own account" }).click();
  await expect(page).toHaveURL(/welcome/);
});

test("one account cannot open another account's meal, photo or data", async ({ page, browser }) => {
  await createAccount(page, { name: "Asha" });
  await page.goto("/food");
  await page.getByRole("button", { name: "Add a food by hand" }).click();
  await page.getByLabel("Food name").fill("Secret dal");
  await page.getByLabel("Choose a photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("button", { name: /^Save / }).click();
  await page.getByRole("link", { name: "Go to home page" }).click();
  const href = await page.getByRole("link", { name: /ecret dal/ }).getAttribute("href");

  const context = await browser.newContext({ baseURL: "http://localhost:3100" });
  const thief = await context.newPage();
  await createAccount(thief, { name: "Thief" });
  await thief.goto(href!);
  await expect(thief.getByText("There is nothing at this address")).toBeVisible();
  // Routes refuse visitors and other websites.
  const visitor = await browser.newContext({ baseURL: "http://localhost:3100" });
  expect((await visitor.request.get("/api/export")).status()).toBe(401);
  expect((await visitor.request.post("/api/ai/parse-meal", { data: { text: "dal" } })).status()).toBe(401);
  expect((await context.request.post("/api/ai/parse-meal", { data: { text: "dal" }, headers: { "sec-fetch-site": "cross-site" } })).status()).toBe(403);
  expect((await context.request.get("/api/export", { headers: { origin: "https://evil.test" } })).status()).toBe(403);
});
