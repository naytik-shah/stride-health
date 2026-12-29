import { expect, test } from "@playwright/test";
import { createAccount, fakeAi, kg, legPress, shot } from "./helpers";

const item = (name: string, amount: number, unit: string, protein_g: number, calories: number, assumed = false) =>
  ({ name, amount, unit, grams: 100, protein_g, calories, assumed, source: "estimated" });
const lunch = { items: [item("Dal", 2, "katori", 14, 220), item("Paneer", 100, "gram", 20, 265)] };

test("log a meal, see protein left, send to trainer, stop the link", async ({ page, browser }) => {
  await createAccount(page, { name: "Naytik", protein: "120" });
  await page.goto("/food");
  await shot(page, "21-food-empty");

  // Photo and words together.
  const picture = await page.screenshot();
  await page.getByLabel("Choose a photo").setInputFiles({ name: "thali.png", mimeType: "image/png", buffer: picture });
  await expect(page.getByAltText("Your meal")).toBeVisible();
  await expect(page.getByText("Not counted yet")).toBeVisible();
  await fakeAi(page, "parse-meal", lunch, 300);
  await page.getByRole("radio", { name: "Lunch" }).click();
  await page.getByLabel("What you ate").fill("do katori dal, 100 gram paneer");
  await page.getByRole("button", { name: "Use these words" }).click();
  const thisMeal = page.getByLabel("This meal");
  await expect(thisMeal).toContainText("34 g protein");
  await expect(thisMeal).toContainText("485 calories");

  // Amount scales the numbers, also when typed digit by digit.
  await page.getByRole("button", { name: "Change Paneer" }).click();
  const amount = page.getByLabel("Paneer, amount");
  await amount.click();
  await amount.pressSequentially("200", { delay: 30 });
  await amount.blur();
  await expect(page.getByLabel("Paneer, protein in grams")).toHaveValue("37.8");
  await page.getByRole("button", { name: "Change Dal" }).click();
  await page.getByLabel("Dal, protein in grams").fill("18");
  await expect(page.getByText("Your numbers.")).toBeVisible();
  await page.reload(); // nothing is lost
  await page.getByRole("button", { name: "Change Dal" }).click();
  await expect(page.getByLabel("Dal, protein in grams")).toHaveValue("18");
  await expect(page.getByAltText("Your meal")).toBeVisible();
  await shot(page, "22-meal-review", true);

  await page.getByRole("button", { name: "Save lunch" }).dblclick();
  await expect(page.getByText("Lunch saved, about 56 g protein.")).toBeVisible();
  await shot(page, "23-meal-saved");
  await page.getByRole("link", { name: "Go to home page" }).click();
  await expect(page.getByLabel("Protein today")).toContainText("64");
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "About 56 g eaten, goal 120 g");
  await expect(page.getByText("Lunch 56 g")).toBeVisible();

  // The corrected dal is remembered. This uses the REAL route: with no AI key it only works from memory.
  await page.unroute("**/api/ai/parse-meal");
  await page.goto("/food");
  await page.getByLabel("What you ate").fill("ek katori dal");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(thisMeal).toContainText("9 g protein");
  await expect(thisMeal).toContainText("110 calories");
  await page.getByRole("radio", { name: "Dinner" }).click();
  await page.getByRole("button", { name: "Save dinner" }).click();
  await expect(page.getByText("Dinner saved, about 9 g protein.")).toBeVisible();

  // Workout, so the message has both parts.
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await fakeAi(page, "parse-workout", legPress);
  await page.getByLabel("Your sets").fill("x");
  await page.getByLabel("Your sets").press("Enter");
  await page.getByRole("button", { name: "Add 3 sets" }).click();
  await page.getByRole("link", { name: "Complete session" }).click();
  await page.getByLabel("Workout name").fill("Leg day");
  await page.getByRole("button", { name: "Save workout" }).click();
  await page.getByRole("link", { name: "Go to home page" }).click();
  await expect(page.getByText("3 x 15 at 40 kg")).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, "24-today-full", true);

  // One tap opens WhatsApp with the message.
  let opened = "";
  await page.route("https://wa.me/**", (r) => { opened = r.request().url(); return r.abort(); });
  await page.getByRole("button", { name: "Send to trainer" }).click();
  await expect.poll(() => opened).not.toBe("");
  const message = new URL(opened).searchParams.get("text")!;
  expect(message).toMatch(/^Naytik, \w{3} \d{1,2} \w{3}\n\nFood: about 65 g protein of 120 g\n- Lunch: 2 katori dal, 200 g paneer\n- Dinner: 1 katori dal\n\nWorkout: Leg day\n- Leg press: 3 x 15 at 40 kg\n\nPhotos and details: http/);
  await page.waitForTimeout(500);
  await page.goto("/today");

  // The trainer has no account.
  const link = message.split("details: ")[1];
  const visitor = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const trainer = await visitor.newPage();
  const reply = await trainer.goto(link);
  expect(reply!.headers()["x-robots-tag"]).toContain("noindex");
  await expect(trainer.getByRole("heading", { name: /^Naytik, / })).toBeVisible();
  const photo = trainer.getByAltText("Lunch photo");
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(100);
  await shot(trainer, "25-trainer", true);
  expect(await trainer.content()).not.toContain("@example.com");
  const photoUrl = await photo.getAttribute("src");
  expect((await trainer.request.get(photoUrl!.replace(/s=\w{6}/, "s=000000"))).status()).toBe(404);
  await trainer.goto(link.slice(0, -4) + "AAAA");
  await expect(trainer.getByText("This link is closed")).toBeVisible();

  // Stopped in Settings.
  await page.goto("/settings");
  await expect(page.getByText("1 link is open.")).toBeVisible();
  await shot(page, "26-settings", true);
  await page.getByRole("button", { name: "Stop all links" }).click();
  await expect(page.getByText("No links are open.")).toBeVisible();
  await trainer.goto(link);
  await expect(trainer.getByText("This link is closed")).toBeVisible();
  await shot(trainer, "27-closed-link");

  // History.
  await page.goto("/history");
  await shot(page, "28-history", true);
  await page.locator('a[aria-label*="workout and food"]').click();
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();
  await shot(page, "29-day", true);
  await page.getByRole("link", { name: /Dinner/ }).click();
  await page.getByRole("button", { name: "Change Dal" }).click();
  await page.getByLabel("Dal, amount").fill("2");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("link", { name: /Dinner/ })).toContainText("Dal, 2 katori");
  await page.getByRole("link", { name: /Dinner/ }).click();
  await page.getByRole("button", { name: "Delete this meal" }).click();
  await page.getByRole("button", { name: "Delete meal" }).click();
  await expect(page.getByRole("link", { name: /Dinner/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Delete workout" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete workout" }).click();
  await expect(page.getByText("No workout logged on this day.")).toBeVisible();
});

test("photo only, by hand, wrong files, and AI that is not available", async ({ page }) => {
  await createAccount(page, { name: "Asha", protein: "100" });
  await page.goto("/food");
  // The real route, with no key: must fail kindly and keep the words.
  await page.getByLabel("What you ate").fill("do roti aur dal");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(page.getByText("That did not work. Try again, or type it by hand.")).toBeVisible();
  await expect(page.getByLabel("What you ate")).toHaveValue("do roti aur dal");
  await shot(page, "30-meal-ai-failed");
  await page.getByRole("button", { name: "Enter it by hand" }).click();
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByText("Give every food a name, or remove it.")).toBeVisible();
  await page.getByLabel("Food name").fill("Roti");
  await page.getByLabel("Roti, amount").fill("2");
  await page.getByLabel("Roti, protein in grams").fill("6");
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByText(/saved, about 6 g protein/)).toBeVisible();

  await page.getByRole("button", { name: "Log another meal" }).click();
  await page.getByLabel("Choose a photo").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await expect(page.getByText("That photo could not be opened.")).toBeVisible();
  await page.getByLabel("Take a photo").setInputFiles({ name: "a.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("radio", { name: "Snack" }).click();
  // Photo upload fails once, then works. The meal is not lost.
  await page.route("**/api/photos", (r) => r.abort());
  await page.getByRole("button", { name: "Save snack" }).click();
  await expect(page.getByText("Your meal is still here.")).toBeVisible();
  await page.unroute("**/api/photos");
  await page.getByRole("button", { name: "Save snack" }).click();
  await expect(page.getByText("Snack saved. It is not counted yet.")).toBeVisible();
  await page.getByRole("link", { name: "Go to home page" }).click();
  await expect(page.getByText("not counted yet", { exact: true })).toBeVisible();
  await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuetext", "About 6 g eaten, goal 100 g");
  await shot(page, "31-today-photo-only", true);
});

test("saving fails: the workout stays, and saving again makes one entry", async ({ page }) => {
  await createAccount(page);
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await fakeAi(page, "parse-workout", { exercises: [{ exerciseId: "bench_press", name: "Bench press", sets: [kg(12, 50)] }], correctsPrevious: false, unclear: [] });
  await page.getByLabel("Your sets").fill("x");
  await page.getByLabel("Your sets").press("Enter");
  await page.getByRole("button", { name: "Add 1 set" }).click();
  await page.getByRole("link", { name: "Complete session" }).click();
  await page.route("**/workout/review", (r) => (r.request().method() === "POST" ? r.abort() : r.continue()));
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Not saved: the internet dropped.")).toBeVisible();
  await shot(page, "32-save-failed", true);
  // The save reaches the server but the answer is lost.
  await page.unroute("**/workout/review");
  await page.route("**/workout/review", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    await r.fetch();
    return r.abort();
  });
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Not saved: the internet dropped.")).toBeVisible();
  await page.unroute("**/workout/review");
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Workout is saved")).toBeVisible();
  const data = await (await page.request.get("/api/export", { headers: { "sec-fetch-site": "same-origin" } })).json();
  expect(data.workouts).toHaveLength(1);
  expect(data.workout_sets).toHaveLength(1);
});
