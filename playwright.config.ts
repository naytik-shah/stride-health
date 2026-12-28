import { defineConfig, devices } from "@playwright/test";

// The tests start their own copy of the app on port 3100, with its own empty data folder.
// AI answers are faked INSIDE the tests only, so running them never uses Sarvam credits.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  retries: 0,
  reporter: "list",
  use: {
    ...devices["Pixel 7"],
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    baseURL: "http://localhost:3100",
    timezoneId: "Asia/Kolkata",
    locale: "en-IN",
    launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
    trace: "off",
  },
  webServer: {
    command: "rm -rf .local-data/e2e && npx next dev -p 3100",
    url: "http://localhost:3100/welcome",
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      NEXT_DIST_DIR: ".next-e2e", LOCAL_DATA_DIR: ".local-data/e2e",
      PHOTO_SUGGESTIONS: "on",
      // Empty on purpose: no test can ever spend credits or touch a real database.
      SARVAM_API_KEY: "", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_ANON_KEY: "", SUPABASE_SERVICE_ROLE_KEY: "",
    },
  },
});
