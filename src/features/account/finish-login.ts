import "server-only";
import { after, NextResponse } from "next/server";
import { client, cookieOptions, loginName, serverDb, sessionName, type Settings } from "@/lib/supabase/client";
import { recordOpsEvent } from "@/features/monitoring/logger";
import { deleteLinkCookieName, reauthCookieName } from "./reauth";
import { googleCookie } from "./google";

export function authRedirect(config: Settings, path: string) {
  const response = NextResponse.redirect(new URL(path, config.origin), 303);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

// Both providers reach this point only after Firebase confirms the same verified UID and email.
export async function finishLogin(
  config: Settings, identity: { uid: string; email: string }, provider: "email" | "google",
) {
  const go = (path: string) => authRedirect(config, path);
  const old = await serverDb();
  if (old && (await old.rpc("end_session")).error) {
    void recordOpsEvent("session", "end_previous_session", {
      ok: false,
      severity: "error",
      errorCode: "LOGOUT_FAILED",
    });
    return go("/dang-nhap?loi=dang-xuat");
  }
  const { data, error } = await client(config).rpc("issue_session", {
    issuer: config.issuer,
    subject: identity.uid,
    address: identity.email,
  });
  if (error || !data) {
    if (error?.message.includes("ACCOUNT_DELETED")) {
      void recordOpsEvent("auth", "issue_session_blocked_deleted", {
        ok: false,
        severity: "info",
        errorCode: "ACCOUNT_DELETED",
      });
      const response = go("/dang-nhap?loi=da-xoa");
      response.cookies.delete(loginName);
      response.cookies.delete(sessionName);
      return response;
    }
    void recordOpsEvent("session", "issue_session", {
      ok: false,
      severity: "critical",
      errorCode: error?.code ?? "SESSION_ISSUE_FAILED",
    });
    return go("/dang-nhap?loi=phien");
  }
  after(async () => {
    await recordOpsEvent("auth", provider === "google" ? "google_sign_in" : "sign_in", { ok: true });
  });
  const response = go("/");
  response.cookies.set(sessionName, data, cookieOptions(config, 86400));
  for (const name of [loginName, googleCookie, reauthCookieName, deleteLinkCookieName]) response.cookies.delete(name);
  return response;
}
