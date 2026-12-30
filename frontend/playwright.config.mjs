import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  expect: {timeout: 12000},
  timeout: 60000,
  use: {
    launchOptions: process.env.SARV_TEST_HOME ? {env:{...process.env,HOME:process.env.SARV_TEST_HOME,CFFIXED_USER_HOME:process.env.SARV_TEST_HOME}} : {},
    browserName: process.env.SARV_BROWSER || "chromium",
    baseURL: process.env.HOTEL_WEB_URL || "http://127.0.0.1:13000",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
  },
  workers: 1,
});
