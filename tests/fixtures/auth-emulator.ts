import { setTimeout as delay } from "node:timers/promises";
import { expect, type APIRequestContext, type Page } from "@playwright/test";

const auth = "http://127.0.0.1:9099";
const app = "http://127.0.0.1:3210";
export const authInbox = auth + "/emulator/v1/projects/demo-hanami/oobCodes";
type Intent = "login" | "delete";
type Email = { email: string; requestType: string; oobLink: string };

function localUrl(value: unknown, origin: string, path: string) {
  if (typeof value === "string" && URL.canParse(value)) {
    const url = new URL(value);
    if (url.origin === origin && url.pathname === path && !url.username && !url.password) return url;
  }
  throw Error("Unexpected Firebase emulator URL for " + path);
}

// Both GETs are read-only for mode=signIn. Never follow a redirect here:
// only the browser may redeem the one-time code, using its own challenge cookie.
async function emulatorGet(request: APIRequestContext, url: string, stage: "inbox" | "action") {
  const backoff = [100, 400, 1000];
  for (let attempt = 0; ; attempt++) {
    try {
      return await request.get(url, { maxRedirects: 0, maxRetries: 0, timeout: 5000 });
    } catch (error) {
      // Playwright's error includes the whole email link. Log only the transport error.
      const reason = error instanceof Error && /\b(ECONNREFUSED|ECONNRESET)\b/.exec(error.message)?.[1];
      if (!reason || attempt >= backoff.length)
        throw Error("Auth Emulator 127.0.0.1:9099 " + stage + " failed (" + (reason || "request error") + ")");
      console.warn("Auth Emulator " + stage + " " + reason + ", retrying local GET " + (attempt + 1));
      await delay(backoff[attempt]);
    }
  }
}

async function emailAction(request: APIRequestContext, email: string, intent: Intent) {
  const inbox = await emulatorGet(request, authInbox, "inbox");
  try {
    if (inbox.status() !== 200) throw Error("Auth Emulator inbox HTTP " + inbox.status());
    const data = await inbox.json().catch(() => null);
    const items: Email[] = Array.isArray(data?.oobCodes) ? data.oobCodes : [];
    const item = items.findLast(entry => entry?.email === email && entry.requestType === "EMAIL_SIGNIN");
    if (!item) throw Error("No sign-in email for the expected test account");
    const action = localUrl(item.oobLink, auth, "/emulator/action");
    const params = action.searchParams;
    const target = localUrl(params.get("continueUrl"), app, "/auth/callback").searchParams;
    if (params.get("mode") !== "signIn" || !params.get("oobCode") || !target.get("state") ||
        target.get("intent") !== (intent === "delete" ? "delete" : null)) {
      throw Error("Unexpected sign-in email or reauthentication intent");
    }
    return { url: action.href, code: params.get("oobCode"), target };
  } finally {
    await inbox.dispose();
  }
}

export async function openEmulatorEmail(page: Page, email: string, intent: Intent) {
  const action = await emailAction(page.request, email, intent);

  async function followLink() {
    // Use the inbox HTTP client for Firebase's real 303. Chrome only needs the
    // application origin, even in a second isolated browser context.
    const response = await emulatorGet(page.request, action.url, "action");
    let callback: URL;
    try {
      if (response.status() !== 303) throw Error("Auth Emulator action HTTP " + response.status());
      callback = localUrl(response.headers().location, app, "/auth/callback");
      const params = callback.searchParams;
      if (params.get("mode") !== "signIn" || params.get("oobCode") !== action.code ||
          params.get("state") !== action.target.get("state") || params.get("intent") !== action.target.get("intent")) {
        throw Error("Firebase redirect does not match the selected email");
      }
    } finally {
      await response.dispose();
    }
    await page.goto(callback.href).catch(() => {
      throw Error("Hanami /auth/callback navigation failed on port 3210. The code was not retried.");
    });
  }

  await followLink();
  // The single-use test deliberately reopens the very same email after login.
  return followLink;
}

export async function login(page: Page, email = "test@example.invalid") {
  await page.goto("/dang-nhap");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi liên kết đăng nhập" }).click();
  await expect(page.locator("h1")).toHaveText("Kiểm tra hộp thư");
  return openEmulatorEmail(page, email, "login");
}
