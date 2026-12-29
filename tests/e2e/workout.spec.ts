import { expect, test } from "@playwright/test";
import { createAccount, fakeAi, kg, legPress, shot } from "./helpers";

test("type sets, review, save, and see them next time", async ({ page }) => {
  await page.goto("/");
  await shot(page, "01-welcome", true);
  await createAccount(page, { name: "Naytik" });
  await page.getByRole("link", { name: "Workout" }).click();
  await expect(page.getByRole("heading", { name: "Your routines" })).toBeVisible();
  await shot(page, "02-workout-start");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await shot(page, "03-workout-empty");

  await fakeAi(page, "parse-workout", legPress, 500);
  const box = page.getByLabel("Your sets");
  await box.fill("Teen set leg press, 15 reps, 40 kilo");
  await box.press("Enter");
  await expect(page.getByText("Thinking")).toBeVisible();
  await shot(page, "04-thinking");
  await expect(page.getByRole("heading", { name: "Is this right?" })).toBeVisible();
  await page.waitForTimeout(300);
  await shot(page, "05-heard");
  await page.getByLabel("Leg press, set 3, reps").fill("12");
  await page.getByRole("button", { name: "Add 3 sets" }).click();
  await expect(page.getByRole("heading", { name: "Leg press" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Add set 4" })).toBeVisible();
  await shot(page, "06-active", true);

  // A page refresh keeps the workout.
  await page.reload();
  await expect(page.getByLabel("Leg press, set 3, reps")).toHaveValue("12");

  // By hand: bigger weight, one more set.
  await page.getByRole("button", { name: "More weight" }).click();
  await page.getByRole("button", { name: "Add set 4" }).click();
  await expect(page.getByLabel("Leg press, set 4, weight")).toHaveValue("42.5");

  await page.getByRole("link", { name: "Complete session" }).click();
  await expect(page.getByRole("heading", { name: "Check your workout" })).toBeVisible();
  await shot(page, "07-review", true);
  await page.getByRole("button", { name: "Save workout" }).dblclick();
  await expect(page.getByText("Workout is saved")).toBeVisible();
  await shot(page, "08-saved");

  // Next time, the numbers are ready.
  await page.getByRole("link", { name: "Workout", exact: true }).click();
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await page.getByRole("button", { name: "Choose an exercise" }).click();
  await page.getByLabel("Search exercises").fill("leg press");
  await page.waitForTimeout(300);
  await shot(page, "09-picker");
  await page.getByRole("button", { name: /^Leg press/ }).first().click();
  await expect(page.getByText("15 at 40 kg, 15 at 40 kg, 12 at 40 kg, 12 at 42.5 kg")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Reps", exact: true })).toHaveValue("15");
  await expect(page.getByRole("textbox", { name: "Weight", exact: true })).toHaveValue("40");
  await shot(page, "10-last-time");

  // Double tap on Save made only one workout.
  const response = await page.request.get("/api/export", { headers: { "sec-fetch-site": "same-origin" } });
  expect((await response.json()).workouts).toHaveLength(1);
});

test("missing numbers, unknown exercise, corrections and AI failure", async ({ page }) => {
  await createAccount(page);
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  const box = page.getByLabel("Your sets");

  // AI failure keeps the words.
  await fakeAi(page, "parse-workout", { status: 502, body: { code: "failed", message: "That did not work. Try again, or type it by hand." } });
  await box.fill("zercher carry 40 kilo");
  await box.press("Enter");
  await expect(page.getByRole("alert").filter({ hasText: "did not work" })).toBeVisible();
  await expect(box).toHaveValue("zercher carry 40 kilo");
  await shot(page, "11-ai-failed");
  await page.reload();
  await expect(box).toHaveValue("zercher carry 40 kilo");

  // No internet keeps the words too.
  await fakeAi(page, "parse-workout", "offline");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(page.getByText("No internet right now.")).toBeVisible();

  // Missing reps and an unknown exercise cannot be confirmed until fixed.
  await fakeAi(page, "parse-workout", { exercises: [{ exerciseId: null, name: "Zercher carry", sets: [kg(null, 40)] }], correctsPrevious: false, unclear: ["uske baad"] });
  await page.getByRole("button", { name: "Use these words" }).click();
  const confirm = page.getByRole("button", { name: "Add 1 set" });
  await expect(confirm).toBeDisabled();
  await page.waitForTimeout(300);
  await shot(page, "12-missing");
  await page.getByRole("button", { name: /Not in your list/ }).click();
  await page.waitForTimeout(300);
  await shot(page, "13-add-own");
  await page.getByRole("button", { name: "Add “Zercher carry”" }).click();
  await expect(page.getByText("Fill the yellow boxes.")).toBeVisible();
  await page.getByLabel("Zercher carry, set 1, reps").fill("10");
  await confirm.click();
  await expect(page.getByRole("heading", { name: "Zercher carry" })).toBeVisible();

  // "Nahi, 45 kilo" replaces the sets instead of adding more.
  let sent = "";
  await fakeAi(page, "parse-workout", (body) => {
    sent = body;
    const id = JSON.parse(body).previous.exerciseId;
    return { exercises: [{ exerciseId: id, name: "Zercher carry", sets: [kg(10, 45)] }], correctsPrevious: true, unclear: [] };
  });
  await box.fill("nahi, 45 kilo");
  await box.press("Enter");
  await page.getByRole("button", { name: "Yes, change them" }).click();
  expect(JSON.parse(sent).previous.name).toBe("Zercher carry");
  await expect(page.getByLabel("Zercher carry, set 1, weight")).toHaveValue("45");
  await expect(page.getByLabel("Zercher carry, set 2, weight")).toHaveCount(0);

  // Nothing understood gives a hint, not an empty screen.
  await fakeAi(page, "parse-workout", { exercises: [], correctsPrevious: false, unclear: ["hello"] });
  await box.fill("hello");
  await box.press("Enter");
  await expect(page.getByText("I did not find a set in that.")).toBeVisible();
});

test("empty input and the mic", async ({ page, context }) => {
  await createAccount(page);
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await page.getByLabel("Your sets").press("Enter");
  await expect(page.getByText("Say or type a set first.")).toBeVisible();

  // Fake microphone: record, stop, transcribe, parse.
  await fakeAi(page, "transcribe", { text: "3 set leg press, 15 reps, 40 kg" }, 700);
  await fakeAi(page, "parse-workout", legPress, 700);
  await page.getByRole("button", { name: "Speak" }).click();
  await expect(page.getByText("Listening")).toBeVisible();
  await page.waitForTimeout(1200);
  await shot(page, "14-listening");
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByText("Writing down your words")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add 3 sets" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  // Hearing fails: the recording can be sent again.
  await fakeAi(page, "transcribe", "offline");
  await page.getByRole("button", { name: "Speak" }).click();
  await page.waitForTimeout(1000);
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByRole("button", { name: "Send recording again" })).toBeVisible();
  await fakeAi(page, "transcribe", { text: "3 set leg press, 15 reps, 40 kg" });
  await page.getByRole("button", { name: "Send recording again" }).click();
  await expect(page.getByRole("button", { name: "Add 3 sets" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();

  // Too short.
  await page.getByRole("button", { name: "Speak" }).click();
  await page.getByRole("button", { name: "Stop listening" }).click();
  await expect(page.getByText("That was too short.")).toBeVisible();

  // Mic refused: typing still works.
  await context.clearPermissions();
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); });
  await page.getByRole("button", { name: "Speak" }).click();
  await expect(page.getByText("The mic is off for this app.")).toBeVisible();
  await shot(page, "15-mic-refused");
  await page.getByLabel("Your sets").fill("3 set leg press");
  await page.getByRole("button", { name: "Use these words" }).click();
  await expect(page.getByRole("button", { name: "Add 3 sets" })).toBeVisible();
});

test("routines: create, start, change today without changing the routine", async ({ page }) => {
  await createAccount(page);
  await page.goto("/workout/routines/new");
  await page.getByRole("button", { name: "Save routine" }).click();
  await expect(page.getByText("Give the routine a name")).toBeVisible();
  await page.getByLabel("Routine name").fill("Leg day");
  for (const name of ["Leg press", "Leg extension"]) {
    await page.getByRole("button", { name: "Add exercise" }).click();
    await page.getByLabel("Search exercises").fill(name);
    await page.getByRole("button", { name: new RegExp(`^${name}`) }).first().click();
  }
  await shot(page, "16-routine", true);
  await page.getByRole("button", { name: "Save routine" }).click();
  await expect(page.getByRole("button", { name: "Start Leg day" })).toBeVisible();
  await shot(page, "17-routines");

  const doOneSetAndSave = async (alsoRoutine: boolean) => {
    await page.getByRole("button", { name: "Start Leg day" }).click();
    await page.getByRole("textbox", { name: "Reps", exact: true }).fill("12");
    await page.getByRole("textbox", { name: "Weight", exact: true }).fill("60");
    await page.getByRole("button", { name: "Add set 1" }).click();
    await page.getByRole("link", { name: "Complete session" }).click();
    await expect(page.getByText("Update the Leg day routine too")).toBeVisible();
    if (alsoRoutine) await page.getByRole("switch").click();
    await shot(page, "18-review-routine", true);
    await page.getByRole("button", { name: "Save workout" }).click();
    await expect(page.getByText("Leg day is saved")).toBeVisible();
    await page.getByRole("link", { name: "Workout", exact: true }).click();
  };
  await doOneSetAndSave(false);
  await expect(page.getByText("Leg press, Leg extension")).toBeVisible();
  await doOneSetAndSave(true);
  await expect(page.getByText("Leg press, Leg extension")).toHaveCount(0);

  await page.getByRole("link", { name: "Edit Leg day" }).click();
  await page.getByRole("button", { name: "Delete routine" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete routine" }).click();
  await expect(page.getByText("A routine is a list of exercises")).toBeVisible();
});

test("exercise photos, new best, a gentle idea, streak and badges", async ({ page }) => {
  await createAccount(page);
  const train = async (kilos: string) => {
    await page.goto("/workout");
    await page.getByRole("button", { name: "Start empty workout" }).click();
    await page.getByRole("button", { name: "Choose an exercise" }).click();
    await page.getByLabel("Search exercises").fill("chest machine");
    await page.getByRole("button", { name: "How to do Chest press machine" }).click();
    await expect(page.getByAltText("Chest press machine, finish")).toBeVisible();
    expect(await page.getByAltText("Chest press machine, start").evaluate(async (i: HTMLImageElement) => { await i.decode(); return i.naturalWidth; })).toBeGreaterThan(100);
    await shot(page, "60-exercise-details");
    await page.getByRole("button", { name: "Add this exercise" }).click();
    await page.getByRole("textbox", { name: "Reps", exact: true }).fill("12");
    await page.getByRole("textbox", { name: "Weight", exact: true }).fill(kilos);
    await page.getByRole("button", { name: "Add set 1" }).click();
    await page.getByRole("link", { name: "Complete session" }).click();
    await page.getByRole("button", { name: "Save workout" }).click();
    await expect(page.getByText("Workout is saved")).toBeVisible();
  };
  await train("40");
  await expect(page.getByText(/New best/)).toHaveCount(0); // never the first time
  await train("42.5");
  await expect(page.getByText("New best: Chest press machine 42.5 kg")).toBeVisible();
  await shot(page, "61-new-best");
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await page.getByRole("button", { name: "Choose an exercise" }).click();
  await page.getByRole("button", { name: "Machine", exact: true }).click();
  await page.waitForTimeout(400);
  await shot(page, "62-machines");
  await page.getByRole("button", { name: /^Chest press machine/ }).click();
  await expect(page.getByText("Try 45 kg if it felt easy.")).toBeVisible();
  await page.goto("/today");
  await expect(page.getByText("2 of 3 workouts this week")).toBeVisible();
  await shot(page, "63-home-streak");
  await page.goto("/history");
  await expect(page.getByText("Save 7 workouts, 2 of 7 so far")).toBeVisible();
  await expect(page.getByLabel("Badges").getByText("Earned")).toHaveCount(2);
  await shot(page, "64-badges", true);
});
