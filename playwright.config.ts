import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  timeout: 110000,
  use: {
    baseURL: process.env.TEST_URL || "http://127.0.0.1:3177",
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: process.env.TEST_URL
    ? undefined
    : { command: "npm start -- -p 3177 -H 127.0.0.1", port: 3177 },
});
