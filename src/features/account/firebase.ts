import "server-only";
import { serviceErrorKey } from "../../i18n/service-errors";
import { z } from "zod";
import type { Settings } from "@/lib/supabase/client";

// Use only Google Auth REST responses from server-initiated requests. No browser-supplied UID or token.
async function auth(
  config: Settings,
  method: "sendOobCode" | "signInWithEmailLink" | "lookup" | "delete" | "createAuthUri" | "signInWithIdp",
  body: Record<string, unknown>,
) {
  const base =
    config.firebaseProject === "demo-hanami" &&
    process.env.FIREBASE_AUTH_EMULATOR_HOST === "127.0.0.1:9099" &&
    config.origin.startsWith("http://127.0.0.1:")
      ? "http://127.0.0.1:9099/identitytoolkit.googleapis.com"
      : "https://identitytoolkit.googleapis.com";
  const url = new URL(base + "/v1/accounts:" + method);
  url.searchParams.set("key", config.firebaseKey);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Firebase-Locale": "vi" },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    return { ok: res.ok, status: res.status, failure: null, body: await res.json().catch(() => null) };
  } catch (error) {
    return { ok: false, status: 0, failure: serviceErrorKey(error, "Chưa gửi được liên kết. Hãy thử lại sau."), body: null };
  }
}

export async function sendEmail(
  config: Settings,
  email: string,
  state: string,
  intent: "login" | "delete" = "login",
) {
  const url = new URL("/auth/callback", config.origin);
  url.searchParams.set("state", state);
  if (intent === "delete") url.searchParams.set("intent", "delete");
  const result = await auth(config, "sendOobCode", {
    requestType: "EMAIL_SIGNIN",
    email,
    continueUrl: url.href,
    canHandleCodeInApp: true,
  });
  if (result.ok) return null;
  const reason = String(result.body?.error?.message ?? "");
  if (result.status === 429 || /TOO_MANY_ATTEMPTS|QUOTA_EXCEEDED/.test(reason))
    return process.env.ENABLE_GOOGLE_SIGN_IN === "1"
      ? "Đã đạt giới hạn gửi thư. Bạn có thể tiếp tục với Google bằng cùng địa chỉ email."
      : "Đã đạt giới hạn gửi thư. Vui lòng thử lại sau.";
  if (/CONFIGURATION_NOT_FOUND|OPERATION_NOT_ALLOWED|UNAUTHORIZED_DOMAIN|INVALID_CONTINUE_URI/.test(reason))
    return "Firebase chưa bật đăng nhập bằng liên kết cho địa chỉ trang này.";
  if (/EMAIL_NOT_FOUND|USER_DISABLED/.test(reason)) return null;
  return result.failure ?? serviceErrorKey(null, "Chưa gửi được liên kết. Hãy thử lại sau.", result.status >= 500 ? result.status : undefined);
}

const user = z.object({
  localId: z.string().min(1).max(128),
  email: z.email(),
  emailVerified: z.literal(true),
  disabled: z.literal(false).optional(),
});

const signedIn = z.object({ idToken: z.string().min(1), localId: z.string().min(1) });

async function confirmedIdentity(config: Settings, response: unknown, email: string) {
  const result = signedIn.safeParse(response);
  if (!result.success) return null;
  const lookup = await auth(config, "lookup", { idToken: result.data.idToken });
  if (!lookup.ok) return null;
  const account = user.safeParse(lookup.body?.users?.[0]);
  if (
    !account.success ||
    account.data.localId !== result.data.localId ||
    account.data.email.toLowerCase() !== email.toLowerCase()
  )
    return null;
  return { uid: account.data.localId, email: account.data.email, idToken: result.data.idToken };
}

export async function verifyEmailWithToken(config: Settings, email: string, oobCode: string) {
  const result = await auth(config, "signInWithEmailLink", { email, oobCode });
  return result.ok ? confirmedIdentity(config, result.body, email) : null;
}

export async function googleAuthorization(config: Settings, continueUri: string): Promise<unknown> {
  const result = await auth(config, "createAuthUri", {
    providerId: "google.com",
    authFlowType: "CODE_FLOW",
    continueUri,
    customParameter: { prompt: "select_account", hl: "vi" },
  });
  return result.ok ? result.body : null;
}

const googleIdentity = signedIn.extend({
  providerId: z.literal("google.com"),
  email: z.email(),
  needConfirmation: z.literal(false).optional(),
  mfaPendingCredential: z.never().optional(),
});

export async function verifyGoogle(config: Settings, requestUri: string, sessionId: string) {
  const result = await auth(config, "signInWithIdp", {
    requestUri, sessionId, returnSecureToken: true, returnIdpCredential: false,
  });
  if (!result.ok) return null;
  const identity = googleIdentity.safeParse(result.body);
  if (!identity.success) return null;
  return confirmedIdentity(config, identity.data, identity.data.email);
}

export async function verifyEmail(config: Settings, email: string, oobCode: string) {
  const verified = await verifyEmailWithToken(config, email, oobCode);
  return verified ? { uid: verified.uid, email: verified.email } : null;
}

export async function deleteFirebaseAccount(
  config: Settings,
  idToken: string,
): Promise<{ ok: boolean; errorCode?: string }> {
  const result = await auth(config, "delete", { idToken });
  if (result.ok) return { ok: true };
  const reason = String(result.body?.error?.message ?? "FIREBASE_DELETE_FAILED");
  if (reason.includes("USER_NOT_FOUND")) return { ok: true };
  const code = /^(TOKEN_EXPIRED|INVALID_ID_TOKEN|CREDENTIAL_TOO_OLD_LOGIN_AGAIN|TOO_MANY_ATTEMPTS_TRY_LATER)\b/.exec(reason);
  return { ok: false, errorCode: code?.[1] ?? "FIREBASE_DELETE_FAILED" };
}
