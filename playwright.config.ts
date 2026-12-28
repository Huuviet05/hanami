import { defineConfig } from "@playwright/test";
import { authInbox } from "./tests/fixtures/auth-emulator";

const production = process.env.TEST_PRODUCTION === "1";
const accounts = process.env.TEST_ACCOUNTS === "1" || process.env.npm_lifecycle_event === "test:accounts";
const port = accounts ? 3210 : production ? 3100 : 3000;
const baseURL = (!accounts && process.env.TEST_URL) || `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests",
  testMatch: accounts ? "**/*.account.ts" : "**/*.spec.ts",
  workers: accounts ? 1 : undefined,
  timeout: 45000,
  use: { baseURL, channel: process.env.BROWSER_CHANNEL || "chrome", locale: "vi-VN" },
  webServer:
    !accounts && process.env.TEST_URL
      ? undefined
      : [
          ...(accounts
            ? [
                {
                  // Avoid EPIPE on Windows without printing emulator sign-in links in the test output.
                  command:
                    "pnpm dlx firebase-tools@16.0.1 emulators:start --only auth --project demo-hanami --config tests/firebase.json --non-interactive" +
                    (process.platform === "win32" ? " >NUL" : ""),
                  // Wait for the demo project inbox, not just an open TCP socket.
                  url: authInbox,
                  timeout: 120000,
                  stdout: "ignore" as const,
                },
              ]
            : []),
          {
            command: accounts
              ? `node --import ./tests/fixtures/google-provider.mjs node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`
              : `pnpm ${production ? "start" : "dev"} --hostname 127.0.0.1 --port ${port}`,
            env: accounts
              ? {
                  SUPABASE_URL: "http://127.0.0.1:3211",
                  SUPABASE_PUBLISHABLE_KEY: "test-only",
                  APP_ORIGIN: baseURL,
                  LOGIN_SECRET: "a".repeat(64),
                  ENABLE_PREVIEW: "0",
                  ENABLE_GOOGLE_SIGN_IN: "1",
                  FIREBASE_PROJECT_ID: "demo-hanami",
                  FIREBASE_WEB_API_KEY: "demo-key",
                  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
                  DB_SESSION_KEY: "b".repeat(64),
                }
              : { ENABLE_PREVIEW: "1" },
            url: baseURL,
            reuseExistingServer: !production && !accounts,
          },
        ],
});
