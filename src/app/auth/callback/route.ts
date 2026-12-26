import type { NextRequest } from "next/server";
import { authRedirect, finishLogin } from "@/features/account/finish-login";
import { settings, loginName, cookieOptions } from "@/lib/supabase/client";
import { unseal } from "@/features/account/expiry";
import { verifyEmailWithToken } from "@/features/account/firebase";
import {
  deleteLinkCookieName,
  reauthCookieName,
  reauthTTL,
  sealReauth,
} from "@/features/account/reauth";
import { session } from "@/features/account/session";
import { recordOpsEvent } from "@/features/monitoring/logger";

export async function GET(request: NextRequest) {
  const config = settings();
  if (!config) return new Response("Chưa cấu hình đăng nhập.", { status: 503 });
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("oobCode");
  const state = searchParams.get("state");
  const intent = searchParams.get("intent") === "delete" ? "delete" : "login";
  const go = (path: string) => authRedirect(config, path);

  if (intent === "delete") {
    const deleteChallenge = request.cookies.get(deleteLinkCookieName)?.value;
    if (
      !code ||
      code.length > 2048 ||
      !deleteChallenge ||
      !state ||
      state.length > 64 ||
      searchParams.get("mode") !== "signIn"
    )
      return go("/cai-dat?loi=xac-thuc-xoa");
    const email = unseal(config.secret, state, deleteChallenge);
    if (!email) return go("/cai-dat?loi=xac-thuc-xoa");
    const current = await session();
    if (!current || current.email.toLowerCase() !== email.toLowerCase())
      return go("/cai-dat?loi=xac-thuc-xoa");
    const identity = await verifyEmailWithToken(config, email, code);
    if (!identity) {
      void recordOpsEvent("deletion", "reauth_verify", {
        ok: false,
        severity: "warn",
        errorCode: "REAUTH_LINK_INVALID",
      });
      return go("/cai-dat?loi=xac-thuc-xoa");
    }
    const sealed = sealReauth(config.secret, {
      email: identity.email,
      uid: identity.uid,
      idToken: identity.idToken,
    });
    const response = go("/cai-dat?xac-thuc-xoa=san-sang");
    response.cookies.set(reauthCookieName, sealed, cookieOptions(config, reauthTTL));
    response.cookies.delete(deleteLinkCookieName);
    return response;
  }

  const challenge = request.cookies.get(loginName)?.value;
  if (
    !code ||
    code.length > 2048 ||
    !challenge ||
    !state ||
    state.length > 64 ||
    searchParams.get("mode") !== "signIn"
  )
    return go("/dang-nhap?loi=lien-ket");
  const email = unseal(config.secret, state, challenge);
  if (!email) return go("/dang-nhap?loi=lien-ket");
  const identity = await verifyEmailWithToken(config, email, code);
  if (!identity) {
    void recordOpsEvent("auth", "verify_email_link", {
      ok: false,
      severity: "warn",
      errorCode: "LINK_INVALID",
    });
    return go("/dang-nhap?loi=lien-ket");
  }
  return finishLogin(config, identity, "email");
}
