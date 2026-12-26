"use server";
import { redirect } from "next/navigation";
import { headers, cookies } from "next/headers";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { serverDb, settings, cookieOptions, loginName, sessionName } from "@/lib/supabase/client";
import { googleAuthorization, sendEmail } from "./firebase";
import { googleCallback, googleChallenge, googleCookie, googleEnabled } from "./google";
import { linkTTL, seal } from "./expiry";
import { deleteLinkCookieName, reauthCookieName } from "./reauth";
import { requireAccount } from "./session";
import { goalSchema, defaultGoal } from "./model";
import { recordOpsEvent } from "@/features/monitoring/logger";

export async function startGoogle() {
  const config = settings();
  if (!config || !googleEnabled() || (await headers()).get("origin") !== config.origin)
    redirect("/dang-nhap?loi=google");
  const payload = await googleAuthorization(config, config.origin + googleCallback);
  const attempt = googleChallenge(payload, config.origin, config.secret);
  if (!attempt) {
    await recordOpsEvent("auth", "google_start", { ok: false, severity: "error", errorCode: "GOOGLE_START_FAILED" });
    redirect("/dang-nhap?loi=google");
  }
  (await cookies()).set(googleCookie, attempt.challenge, cookieOptions(config, linkTTL));
  redirect(attempt.url);
}

export async function sendLink(_: string, form: FormData) {
  const email = z
    .email()
    .max(254)
    .safeParse(String(form.get("email") ?? "").trim());
  if (!email.success) return "Hãy nhập địa chỉ email hợp lệ.";
  const config = settings();
  if (!config) return "Chưa cấu hình đăng nhập.";
  if ((await headers()).get("origin") !== config.origin)
    return "Hãy mở " + config.origin + "/dang-nhap để nhận liên kết trên cùng trình duyệt.";
  const state = randomUUID();
  const value = seal(config.secret, state, email.data);
  const error = await sendEmail(config, email.data, state);
  if (error) {
    void recordOpsEvent("auth", "send_email_link", {
      ok: false,
      severity: "error",
      errorCode: "SEND_LINK_FAILED",
    });
    return error;
  }
  (await cookies()).set(loginName, value, cookieOptions(config, linkTTL));
  redirect("/dang-nhap?da-gui=1");
}
export async function saveGoal(_: string, form: FormData) {
  const { db, id } = await requireAccount();
  const skip = form.get("skip") === "1";
  const goal = goalSchema.safeParse(skip ? defaultGoal : Object.fromEntries(form));
  if (!goal.success) return "Chọn cấp độ, từ 1 đến 240 phút và múi giờ có trong danh sách.";
  const { error } = await db
    .from("profiles")
    .upsert({ user_id: id, ...goal.data }, { onConflict: "user_id", ignoreDuplicates: skip });
  if (error) return "Chưa lưu được mục tiêu. Hãy kiểm tra kết nối rồi thử lại.";
  redirect("/");
}
export async function logout() {
  const db = await serverDb();
  if (db && (await db.rpc("end_session")).error) redirect("/dang-nhap?loi=dang-xuat");
  const jar = await cookies();
  jar.delete(sessionName);
  jar.delete(loginName);
  jar.delete(googleCookie);
  jar.delete(deleteLinkCookieName);
  jar.delete(reauthCookieName);
  redirect("/dang-nhap?da-thoat=1");
}
