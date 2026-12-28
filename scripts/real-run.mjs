// Uses the whole app like a person would, with the REAL Sarvam service (about 6 calls). Nothing is faked except
// that a recorded computer voice is played into the browser's microphone.
// Needs voice-tests-generated/1.wav and 8.wav (npm run voice-test makes the mp3 files; afconvert turns them into wav).
import { chromium, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import path from "node:path";

const PORT = 3150, base = `http://localhost:${PORT}`;
for (const n of [1, 8]) execFileSync("afconvert", ["-f", "WAVE", "-d", "LEI16@16000", "-c", "1", `voice-tests-generated/${n}.mp3`, `voice-tests-generated/${n}.wav`]);
rmSync(".local-data/real-run", { recursive: true, force: true });
const server = spawn("npx", ["next", "dev", "-p", String(PORT)], { env: { ...process.env, NEXT_DIST_DIR: ".next-e2e", LOCAL_DATA_DIR: ".local-data/real-run", SARVAM_CALL_CAP: "145" }, detached: true, stdio: "ignore" });
const calls = () => readFileSync(".local-data/sarvam-calls.log", "utf8").split("\n").filter(Boolean).length;
const before = calls();
let state;
async function phone(voice) {
  const args = ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"];
  if (voice) args.push(`--use-file-for-fake-audio-capture=${path.resolve(`voice-tests-generated/${voice}.wav`)}%noloop`);
  const browser = await chromium.launch({ args });
  const page = await (await browser.newContext({ baseURL: base, viewport: { width: 390, height: 844 }, storageState: state, permissions: ["microphone"], timezoneId: "Asia/Kolkata" })).newPage();
  return { page, close: async () => { state = await page.context().storageState(); await browser.close(); } };
}
const ok = (words) => console.log("ok  ", words);
try {
  for (let i = 0; i < 60; i++) { try { await fetch(`${base}/welcome`); break; } catch { await new Promise((r) => setTimeout(r, 1000)); } }

  let { page, close } = await phone(1);
  await page.goto("/welcome");
  await page.getByLabel("Email").fill("real@example.com");
  await page.getByLabel("Password").fill("gym-pass-123");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Protein goal in grams a day").fill("120");
  await page.getByRole("button", { name: "Save and start" }).click();
  await expect(page).toHaveURL(/today/);
  ok("signed in");
  await page.goto("/workout");
  await page.getByRole("button", { name: "Start empty workout" }).click();
  await page.getByRole("button", { name: /speak/i }).click();
  await page.waitForTimeout(5500);
  await page.getByRole("button", { name: /stop|done/i }).first().click();
  const add = page.getByRole("button", { name: /^Add \d+ sets?/ });
  await expect(add).toBeVisible({ timeout: 40_000 });
  ok(`spoke a set, app understood: ${(await page.getByRole("dialog").innerText()).replace(/\s+/g, " ").slice(0, 200)}`);
  await page.screenshot({ path: "screenshots/tmp/60-real-heard.png" });
  await add.click();
  await page.getByRole("link", { name: "Complete session" }).click();
  await page.getByRole("button", { name: "Save workout" }).click();
  await expect(page.getByText("Workout is saved")).toBeVisible();
  ok("workout saved");
  await close();

  ({ page, close } = await phone(8));
  await page.goto("/food");
  await page.getByRole("button", { name: /speak/i }).click();
  await page.waitForTimeout(6500);
  await page.getByRole("button", { name: /stop|done/i }).first().click();
  await expect(page.getByText(/g protein, .* calories/)).toBeVisible({ timeout: 40_000 });
  ok(`spoke a meal, app understood: ${await page.getByText(/g protein, .* calories/).innerText()}`);
  await page.screenshot({ path: "screenshots/tmp/61-real-meal.png", fullPage: true });
  await page.getByRole("button", { name: /^Save / }).click();
  await expect(page.getByText(/ saved, about/)).toBeVisible();
  await page.goto("/today");
  for (const [button, language] of [["हिन्दी", "Hindi"], ["English", "English"], ["English", "English again"]]) {
    const n = calls();
    await page.getByRole("button", { name: button }).click();
    await expect(page.getByRole("button", { name: "Stop" })).toBeVisible({ timeout: 40_000 });
    ok(`${language} voice is playing (${calls() - n} new calls): ${await page.locator("p[role=status]").innerText()}`);
    await page.screenshot({ path: "screenshots/tmp/62-real-listen.png" });
    await page.getByRole("button", { name: "Stop" }).click();
  }
  await close();
} catch (error) {
  console.log("FAILED:", String(error).slice(0, 1200));
  process.exitCode = 1;
} finally {
  process.kill(-server.pid);
  console.log(`Sarvam calls used: ${calls() - before}. Total so far: ${calls()}`);
}
