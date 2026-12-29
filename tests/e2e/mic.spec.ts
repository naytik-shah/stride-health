import { expect, test, type Page } from "@playwright/test";
import { createAccount, fakeAi, legPress, shot } from "./helpers";

// The big mic in the bottom bar. There must only ever be one on the screen.
const mic = (page: Page) => page.getByRole("button", { name: "Speak" });
const oneMic = async (page: Page) => { await expect(mic(page)).toHaveCount(1); await expect(mic(page)).toBeVisible(); };
const dal = { items: [{ name: "Dal", amount: 1, unit: "katori", grams: 150, protein_g: 8, calories: 140, assumed: false, source: "estimated" }] };
const refuse = (page: Page) => page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });

test("from Today: a set starts listening, and a refresh does not start it again", async ({ page }) => {
  await createAccount(page);
  await oneMic(page);
  await mic(page).click();
  await expect(page.getByRole("heading", { name: "What are you logging?" })).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, "70-chooser");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "What are you logging?" })).toBeHidden();

  await fakeAi(page, "transcribe", { text: "teen set leg press, 15 reps, 40 kilo" });
  await fakeAi(page, "parse-workout", legPress);
  await mic(page).click();
  await page.getByRole("link", { name: /^A set/ }).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await expect(page).toHaveURL(/\/workout$/); // speak=1 is gone
  await expect(page.getByRole("button", { name: "Stop listening" })).toHaveCount(1);
  await expect(mic(page)).toHaveCount(0);
  await page.waitForTimeout(1000);
  await shot(page, "71-listening-set");
  await page.getByRole("button", { name: "Stop listening" }).click();
  await page.getByRole("button", { name: "Add 3 sets" }).click();
  await expect(page.getByRole("heading", { name: "Leg press" })).toBeVisible();
  await oneMic(page);

  await page.reload();
  await expect(page.getByRole("button", { name: "Add set 4" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByText("Listening")).toHaveCount(0);

  // A running workout is kept, not replaced.
  await page.goto("/history");
  await oneMic(page);
  await mic(page).click();
  await page.getByRole("link", { name: /^A set/ }).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add set 4" })).toBeVisible();
});

test("from Today: a meal starts listening. On Workout and Food the mic listens straight away", async ({ page }) => {
  await createAccount(page);
  await fakeAi(page, "transcribe", { text: "ek katori dal" });
  await fakeAi(page, "parse-meal", dal);
  await mic(page).click();
  await page.getByRole("link", { name: /^A meal/ }).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await expect(page).toHaveURL(/\/food$/);
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByLabel("This meal")).toContainText("8 g protein");
  await oneMic(page);
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByText(/saved, about 8 g protein/)).toBeVisible();

  // Right after saving, the mic starts the next meal.
  await oneMic(page);
  await mic(page).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await expect(page.getByText(/saved, about 8 g/)).toHaveCount(0);
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByLabel("This meal")).toContainText("8 g protein");

  // Without a running workout, the mic on Workout starts an empty one and listens.
  await page.goto("/workout");
  await expect(page.getByRole("button", { name: "Start empty workout" })).toBeVisible();
  await oneMic(page);
  await mic(page).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await expect(page.getByRole("heading", { name: "What are you doing first?" })).toBeVisible();
});

test("mic refused: the text box works for a set and for a meal", async ({ page }) => {
  await refuse(page);
  await createAccount(page);
  await fakeAi(page, "parse-workout", legPress);
  await fakeAi(page, "parse-meal", dal);
  await mic(page).click();
  await page.getByRole("link", { name: /^A set/ }).click();
  await expect(page.getByText("The mic is off for this app.")).toBeVisible();
  await shot(page, "72-refused-set");
  await oneMic(page);
  await page.getByLabel("Your sets").fill("teen set leg press");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(page.getByRole("button", { name: "Add 3 sets" })).toBeVisible();

  await page.goto("/today");
  await mic(page).click();
  await page.getByRole("link", { name: /^A meal/ }).click();
  await expect(page.getByText("The mic is off for this app.")).toBeVisible();
  await shot(page, "73-refused-meal");
  await page.getByLabel("What you ate").fill("ek katori dal");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(page.getByLabel("This meal")).toContainText("8 g protein");
});

test("nothing is hidden behind the bar or the mic, and everything is big enough to tap", async ({ page }) => {
  test.setTimeout(150_000);
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Explore with a sample account" }).click();
  await expect(page).toHaveURL(/today/);
  const check = async (where: string) => {
    await page.waitForTimeout(400);
    const found = await page.evaluate(async () => {
      const problems: string[] = [];
      if (document.documentElement.scrollWidth > innerWidth) problems.push("wider than the screen");
      const name = (e: Element) => (e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40);
      const all = [...document.querySelectorAll<HTMLElement>("main a, main button, a, button, input:not([hidden]), textarea, select")];
      for (const e of all) {
        const r = e.getBoundingClientRect();
        if (!r.width || e.getAttribute("role") === "switch") continue; // the switch has a bigger, invisible tap area
        if (r.height < 47.5 || r.width < 44) problems.push(`small: ${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      // Scrolled to the end, the last thing in the page must end above the bar, the text box and the mic.
      scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 200));
      const nav = document.querySelector("nav[aria-label=Main]")!;
      const box = document.querySelector("textarea")?.closest(".fixed");
      const micTop = (document.querySelector('[aria-label="Speak"]') as HTMLElement).getBoundingClientRect().top;
      const top = Math.min(micTop, box?.getBoundingClientRect().top ?? Infinity);
      for (const e of all) if (!nav.contains(e) && !box?.contains(e) && !e.closest(".sticky")) {
        const r = e.getBoundingClientRect();
        if (r.width && r.bottom > top + 0.5) problems.push(`covered: ${name(e)}`);
      }
      return problems;
    });
    expect(found, where).toEqual([]);
  };
  for (const path of ["/today", "/workout", "/food", "/history", "/friends", "/settings", "/workout/routines/new"]) { await page.goto(path); await check(path); }
  await page.goto("/history");
  await page.locator('a[aria-label*="workout and food"]').last().click();
  await expect(page).toHaveURL(/history\/2/);
  await check("one day");
  await page.getByRole("link", { name: /Dinner|Lunch|Breakfast|Snack/ }).first().click();
  await expect(page.getByRole("button", { name: "Delete this meal" })).toBeVisible();
  await check("edit meal");
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start Leg day" }).click();
  await page.getByRole("button", { name: "Add set 1" }).click();
  await check("running workout");
  await page.getByRole("link", { name: "Complete session" }).click();
  await expect(page).toHaveURL(/review/);
  await check("review");
});
