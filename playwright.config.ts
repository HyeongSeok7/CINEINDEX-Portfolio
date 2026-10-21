import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e", workers: 1, fullyParallel: false, timeout: 60000,
  expect: { timeout: 15000 }, reporter: "list", retries: 0,
  use: { baseURL: "http://localhost:3017", viewport: { width: 1280, height: 900 }, trace: "retain-on-failure", screenshot: "only-on-failure" },
});
