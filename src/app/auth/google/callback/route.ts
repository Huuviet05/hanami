import type { NextRequest } from "next/server";
import { googleCookie, googleEnabled, readGoogleCallback } from "@/features/account/google";
import { authRedirect, finishLogin } from "@/features/account/finish-login";
import { verifyGoogle } from "@/features/account/firebase";
import { recordOpsEvent } from "@/features/monitoring/logger";
import { settings } from "@/lib/supabase/client";

export async function GET(request: NextRequest) {
  const config = settings();
  if (!config || !googleEnabled()) return new Response(null, { status: 404 });
  const attempt = readGoogleCallback(
    request.nextUrl.searchParams, request.cookies.get(googleCookie)?.value, config.origin, config.secret,
  );
  // A stale tab must not cancel a newer sign-in in the same browser.
  if (!attempt) return authRedirect(config, "/dang-nhap?loi=google-het-han");
  const fail = (reason: string) => {
    const response = authRedirect(config, "/dang-nhap?loi=" + reason);
    response.cookies.delete(googleCookie);
    return response;
  };
  if (attempt === "cancelled") return fail("google-huy");
  if (attempt === "failed") return fail("google");
  const identity = await verifyGoogle(config, attempt.requestUri, attempt.sessionId);
  if (!identity) {
    await recordOpsEvent("auth", "google_verify", {
      ok: false, severity: "warn", errorCode: "GOOGLE_LOGIN_FAILED",
    });
    return fail("google");
  }
  const response = await finishLogin(config, identity, "google");
  response.cookies.delete(googleCookie);
  return response;
}
