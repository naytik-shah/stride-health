import { expect, test } from "@playwright/test";
import { createAccount, fakeAi, legPress, shot } from "./helpers";

test("slow connection: every step says what it is doing and nothing is saved twice", async ({ page }) => {
  test.setTimeout(120_000);
  await createAccount(page, { name: "Asha" });
  await page.getByText("Nothing yet. Log a meal").waitFor();
  await shot(page, "20-today-empty", true);
  // Like a weak signal in a basement gym: every request takes about 1.5 seconds longer.
  await (await page.context().newCDPSession(page)).send("Network.emulateNetworkConditions", { offline: false, latency: 1500, downloadThroughput: 40_000, uploadThroughput: 20_000 });
  await page.getByRole("link", { name: "Log a set" }).click();
  await expect(page.getByText("Loading")).toBeVisible();
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await fakeAi(page, "parse-workout", legPress, 3000);
  await page.getByLabel("Your sets").fill("teen set leg press");
  await page.getByLabel("Your sets").press("Enter");
  await expect(page.getByText("Thinking")).toBeVisible();
  await page.getByRole("button", { name: /^Add 3 sets/ }).click();
  await page.getByRole("link", { name: "Complete session" }).click();
  const save = page.getByRole("button", { name: "Save workout" });
  await save.dblclick();
  await expect(page.getByRole("button", { name: "Saving" })).toBeDisabled();
  await shot(page, "44-slow-saving");
  await expect(page.getByText("Workout is saved")).toBeVisible({ timeout: 20_000 });
  const data = await (await page.request.get("/api/export", { headers: { "sec-fetch-site": "same-origin" } })).json();
  expect(data.workouts.length).toBe(1);
  expect(data.workout_sets.length).toBe(3);
});
