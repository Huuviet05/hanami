import { NextResponse, type NextRequest } from "next/server";
import { client, settings, sessionName, loginName, cookieOptions, serverDb } from "@/lib/supabase/client";
import { unseal } from "@/features/account/expiry";
import { verifyEmail } from "@/features/account/firebase";

export async function GET(request: NextRequest) {
  const config = settings();
  if (!config) return new Response("Chưa cấu hình đăng nhập.", { status: 503 });
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("oobCode");
  const state = searchParams.get("state");
  const challenge = request.cookies.get(loginName)?.value;
  const go = (path: string) => {
    const response = NextResponse.redirect(new URL(path, config.origin), 303);
    response.headers.set("Cache-Control", "private, no-store");
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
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
  const identity = await verifyEmail(config, email, code);
  if (!identity) return go("/dang-nhap?loi=lien-ket");
  const old = await serverDb();
  if (old && (await old.rpc("end_session")).error) return go("/dang-nhap?loi=dang-xuat");
  const { data, error } = await client(config).rpc("issue_session", {
    issuer: config.issuer,
    subject: identity.uid,
    address: identity.email,
  });
  if (error || !data) return go("/dang-nhap?loi=phien");
  const response = go("/");
  response.cookies.set(sessionName, data, cookieOptions(config, 86400));
  response.cookies.delete(loginName);
  return response;
}
