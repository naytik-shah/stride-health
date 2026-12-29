import { expect, test, type Page } from "@playwright/test";
import { createAccount, fakeAi, shot } from "./helpers";

const food = async (page: Page, name: string, protein: string, button: RegExp = /^Save /) => {
  await page.goto("/food");
  await page.getByRole("button", { name: "Add a food by hand" }).click();
  await page.getByLabel("Food name").fill(name);
  await page.getByLabel(/, protein in grams/).fill(protein);
  await page.getByRole("button", { name: button }).click();
  await expect(page.getByText(/ saved/)).toBeVisible();
};
const workout = async (page: Page, name: string) => {
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await fakeAi(page, "parse-workout", { exercises: [{ exerciseId: "leg_press", name: "Leg press", sets: [{ reps: 12, weight: 143.25, unit: "kg", bodyweight: false }] }], correctsPrevious: false, unclear: [] });
  await page.getByLabel("Your sets").fill("leg press");
  await page.getByLabel("Your sets").press("Enter");
  await page.getByRole("button", { name: /^Add 1 set/ }).click();
  await page.getByRole("link", { name: "Complete session" }).click();
  await page.getByLabel("Workout name").fill(name);
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText(`${name} is saved`)).toBeVisible();
};

test("B1 listen to today: plays, stops, and says so when it fails", async ({ page }) => {
  await createAccount(page, { name: "Asha" });
  await expect(page.getByText("Listen to today")).toBeHidden(); // nothing to read out yet
  await food(page, "Paneer", "20");
  await page.goto("/today");
  // Two seconds of real silence as the "voice".
  const wav = Buffer.alloc(44 + 32000, 128);
  wav.write("RIFF", 0); wav.writeUInt32LE(36 + 32000, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(16000, 28); wav.writeUInt16LE(1, 32); wav.writeUInt16LE(8, 34); wav.write("data", 36); wav.writeUInt32LE(32000, 40);
  await fakeAi(page, "speak", { url: `data:audio/wav;base64,${wav.toString("base64")}`, text: "Asha, you have had about 20 grams of protein today." }, 500);
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "Getting it" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Stop" })).toBeVisible();
  await expect(page.getByText("you have had about 20 grams")).toBeVisible();
  await page.getByText("Listen to today").scrollIntoViewIfNeeded();
  await shot(page, "50-listen");
  await expect(page.getByRole("button", { name: "English" })).toBeVisible(); // it ended by itself
  await fakeAi(page, "speak", { status: 429, body: { code: "limit", message: "Today's AI limit is used up." } });
  await page.getByRole("button", { name: "हिन्दी" }).click();
  await expect(page.getByText("Today's AI limit is used up.")).toBeVisible();
});

test("B2 friend group: join with a code, see only names, leave", async ({ page, browser }) => {
  await createAccount(page, { name: "Asha" });
  await page.goto("/friends");
  await page.getByRole("button", { name: "Create group" }).click();
  await expect(page.getByText("Give the group a name")).toBeVisible();
  await page.getByLabel("Or start a new group").fill("Morning batch");
  await page.getByRole("button", { name: "Create group" }).dblclick();
  await expect(page.getByText("You are in Morning batch")).toBeVisible();
  const code = (await page.locator("p.select-all").innerText()).trim();
  expect(code).toMatch(/^[A-Z2-9]{8}$/);
  await page.getByText("Friends join with this code").scrollIntoViewIfNeeded();
  await shot(page, "51-group-settings");
  const invite = new URL((await page.getByRole("link", { name: "Share invite" }).getAttribute("href"))!);
  expect(invite.host).toBe("wa.me");
  expect(invite.searchParams.get("text")).toContain(code);
  expect(invite.searchParams.get("text")).toContain("https://stride-health-two.vercel.app");
  await page.goto("/today");
  await expect(page.getByText("No finished workouts yet.")).toBeVisible();

  const context = await browser.newContext({ baseURL: "http://localhost:3100", viewport: { width: 390, height: 844 } });
  const friend = await context.newPage();
  await createAccount(friend, { name: "Rahul" });
  await friend.goto("/friends");
  await friend.getByLabel("Code from a friend").fill("abc");
  await friend.getByRole("button", { name: "Join group" }).click();
  await expect(friend.getByText("The code has 8 letters")).toBeVisible();
  await friend.getByLabel("Code from a friend").fill("ZZZZ-ZZZZ");
  await friend.getByRole("button", { name: "Join group" }).click();
  await expect(friend.getByText("No group has this code.")).toBeVisible();
  await friend.getByLabel("Code from a friend").fill(` ${code.toLowerCase().slice(0, 4)}-${code.toLowerCase().slice(4)} `);
  await friend.getByRole("button", { name: "Join group" }).click();
  await expect(friend.getByText("You are in Morning batch")).toBeVisible();
  await food(friend, "Secret paneer", "20");
  await workout(friend, "Leg day");

  await page.reload();
  await expect(page.getByText("Rahul finished Leg day")).toBeVisible();
  const html = await page.content();
  expect(html).not.toContain("143.25");
  expect(html).not.toContain("Secret paneer");
  await page.getByText("Morning batch").scrollIntoViewIfNeeded();
  await shot(page, "52-group-today");

  await page.goto("/friends");
  const board = page.getByLabel("This week in your group");
  await expect(board.getByRole("listitem")).toHaveText([/Rahul.*1/, /Asha \(you\).*0/]);
  const seen = await page.content();
  for (const secret of ["143.25", "Secret paneer", "@example.com"]) expect(seen).not.toContain(secret);
  await shot(page, "65-friends", true);
  await page.goto("/today");

  await friend.goto("/friends");
  await friend.getByRole("button", { name: "Leave group" }).click();
  await friend.getByRole("dialog").getByRole("button", { name: "Leave group" }).click();
  await expect(friend.getByLabel("Code from a friend")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No finished workouts yet.")).toBeVisible();
});

test("B3 weekly recap", async ({ page }) => {
  await createAccount(page, { name: "Asha" });
  await page.goto("/history");
  await expect(page.getByText("Your averages show here")).toBeVisible();
  await food(page, "Paneer", "20");
  await food(page, "Whey", "24");
  await workout(page, "Leg day");
  await page.goto("/history");
  const recap = page.getByLabel("This week");
  await expect(recap).toContainText("44 g");
  await expect(recap).toContainText("the 1 day with a counted meal");
  await page.context().clearCookies();
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Explore with a sample account" }).click();
  await expect(page).toHaveURL(/today/);
  await page.goto("/history");
  await expect(page.getByLabel("This week")).toBeVisible();
  await expect(page.getByLabel("This week")).toContainText(/last week/);
  await page.getByLabel("This week").scrollIntoViewIfNeeded();
  await shot(page, "53-recap");
});

test("B4 supplements: off by default, add, tick, untick, remove", async ({ page }) => {
  await createAccount(page, { name: "Asha" });
  await expect(page.getByText("Supplements")).toBeHidden();
  await page.goto("/settings");
  const toggle = page.getByRole("switch", { name: "Supplements" });
  await expect(toggle).not.toBeChecked();
  await toggle.click();
  await page.getByRole("button", { name: "Add supplement" }).click();
  await expect(page.getByText("Give it a name and a time.")).toBeVisible();
  for (const [name, time] of [["Creatine", "00:00"], ["Omega 3", "23:59"]]) {
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Time", { exact: true }).fill(time);
    await page.getByRole("button", { name: "Add supplement" }).click();
    await expect(page.getByRole("button", { name: `Remove ${name}` })).toBeVisible();
  }
  await toggle.scrollIntoViewIfNeeded();
  await shot(page, "54-supplement-settings");
  await page.goto("/today");
  await expect(page.getByText("Later: Omega 3 11:59 pm")).toBeVisible();
  const box = page.getByRole("checkbox", { name: /Creatine/ });
  await box.click();
  await expect(box).toBeChecked();
  await page.waitForLoadState("networkidle");
  await page.reload();
  await expect(box).toBeChecked();
  await shot(page, "55-supplements-today");
  await box.click();
  await expect(box).not.toBeChecked();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Remove Creatine" }).click();
  await expect(page.getByRole("button", { name: "Remove Creatine" })).toBeHidden();
  await toggle.click();
  await expect(toggle).not.toBeChecked();
  await page.goto("/today");
  await expect(page.getByText("Omega 3")).toBeHidden();
});

test("B5 repeat a meal: one tap, no AI, undo", async ({ page }) => {
  let ai = 0;
  page.on("request", (r) => { if (r.url().includes("/api/ai/")) ai++; });
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Explore with a sample account" }).click();
  await expect(page).toHaveURL(/today/);
  await page.goto("/food");
  await page.getByRole("radio", { name: "Lunch" }).click();
  await expect(page.getByText("One tap saves it as lunch.")).toBeVisible();
  await shot(page, "56-repeat", true);
  await page.getByRole("button", { name: /Same as yesterday/ }).dblclick();
  await expect(page.getByText(/Lunch saved, about \d+ g protein/)).toBeVisible();
  await shot(page, "57-repeat-saved");
  const lunches = async () => {
    const data = await (await page.request.get("/api/export", { headers: { "sec-fetch-site": "same-origin" } })).json();
    const day = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    return data.meals.filter((m: { kind: string; eaten_at: string }) => m.kind === "lunch" && day(m.eaten_at) === day(new Date().toISOString())).length;
  };
  const before = await lunches();
  expect(before).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Eat it again")).toBeVisible();
  expect(await lunches()).toBe(before - 1);
  await page.route("**/food", (r) => (r.request().method() === "POST" ? r.abort() : r.fallback()));
  await page.getByRole("button", { name: /Same as yesterday/ }).click();
  await expect(page.getByText("Not saved: the internet dropped.")).toBeVisible();
  expect(ai).toBe(0);
});

test("B6 photo suggestions: the user ticks foods and gives amounts", async ({ page }) => {
  await createAccount(page, { name: "Asha" });
  await page.goto("/food");
  await expect(page.getByText("Suggest foods from the photo")).toBeHidden();
  await page.getByLabel("Choose a photo").setInputFiles({ name: "thali.png", mimeType: "image/png", buffer: await page.screenshot() });
  await page.getByRole("button", { name: "Suggest foods from the photo" }).click(); // real route, no AI key
  await expect(page.getByText("That did not work. Try again, or type it by hand.")).toBeVisible();
  await fakeAi(page, "suggest-foods", { foods: ["Dal", "Roti", "Kheer"] }, 200);
  await page.getByRole("button", { name: "Suggest foods from the photo" }).click();
  await page.getByRole("checkbox", { name: "Dal" }).click();
  await page.getByRole("checkbox", { name: "Roti" }).click();
  await page.getByRole("button", { name: "Use these foods" }).click();
  await expect(page.getByText("Write how much for each food")).toBeVisible();
  await page.getByLabel("Dal, how much").fill("1 katori");
  await page.getByLabel("Roti, how much").fill("2");
  await shot(page, "58-photo-suggest", true);
  let asked = "";
  await fakeAi(page, "parse-meal", (body) => { asked = body; return { items: [{ name: "Dal", amount: 1, unit: "katori", grams: 150, protein_g: 8, calories: 140, assumed: false, source: "estimated" }] }; });
  await page.getByRole("button", { name: "Use these foods" }).click();
  await expect(page.getByLabel("This meal")).toContainText("8 g protein");
  await expect(page.getByLabel("This meal")).toContainText("140 calories");
  expect(asked).toContain("1 katori Dal, 2 Roti");
  expect(asked).not.toContain("Kheer");
});
