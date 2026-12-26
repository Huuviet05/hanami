"use server";
import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { client, cookieOptions, loginName, sessionName, settings } from "@/lib/supabase/client";
import { list as listPrivateSources, removeSource } from "@/features/private-library/repository";
import { requireAccount } from "@/features/account/session";
import { seal } from "@/features/account/expiry";
import { deleteFirebaseAccount, sendEmail } from "@/features/account/firebase";
import {
  deleteLinkCookieName,
  deleteLinkTTL,
  reauthCookieName,
  unsealReauth,
} from "@/features/account/reauth";
import { recordOpsEvent } from "@/features/monitoring/logger";

const requestSchema = z.object({
  request_id: z.uuid(),
  tracking_code: z.string(),
  firebase_uid: z.string(),
  status: z.string(),
});

export async function requestDeleteReauth() {
  const user = await requireAccount();
  const config = settings();
  if (!config) return "Chưa cấu hình đăng nhập.";
  if ((await headers()).get("origin") !== config.origin)
    return "Hãy mở " + config.origin + "/cai-dat để gửi liên kết xác thực lại.";
  const state = randomUUID();
  const value = seal(config.secret, state, user.email);
  const error = await sendEmail(config, user.email, state, "delete");
  if (error) {
    void recordOpsEvent("deletion", "send_reauth_link", {
      ok: false,
      severity: "error",
      errorCode: "REAUTH_SEND_FAILED",
    });
    return error;
  }
  (await cookies()).set(deleteLinkCookieName, value, cookieOptions(config, deleteLinkTTL));
  redirect("/cai-dat?xac-thuc-xoa=da-gui");
}

export async function cancelDeleteReauth() {
  const jar = await cookies();
  jar.delete(deleteLinkCookieName);
  jar.delete(reauthCookieName);
  redirect("/cai-dat?xac-thuc-xoa=huy");
}

export async function confirmDeleteAccount(_: string, form: FormData) {
  const user = await requireAccount();
  const config = settings();
  if (!config) return "Chưa cấu hình hệ thống.";
  if (form.get("confirm_checkbox") !== "on")
    return "Vui lòng tích xác nhận bạn hiểu dữ liệu cá nhân sẽ bị xóa.";
  if (String(form.get("confirm_phrase") ?? "").trim() !== "XÓA TÀI KHOẢN")
    return "Hãy nhập chính xác cụm XÓA TÀI KHOẢN để xác nhận cuối.";

  const jar = await cookies();
  const rawReauth = jar.get(reauthCookieName)?.value;
  const reauth = rawReauth ? unsealReauth(config.secret, rawReauth) : null;
  if (!reauth || reauth.email.toLowerCase() !== user.email.toLowerCase()) {
    return "Xác thực lại đã hết hạn. Vui lòng gửi lại liên kết xác nhận qua email.";
  }

  // Storage RLS needs an active owner session. Never orphan files on revocation.
  try {
    for (const source of await listPrivateSources(user)) {
      await removeSource(user, source.id, "delete");
    }
  } catch {
    return "Chưa dọn hết tệp trong thư viện cá nhân. Hãy thử lại trước khi xóa tài khoản.";
  }

  // Step 1: Create deletion request + tombstone & revoke all Hanami sessions immediately.
  const reqRes = await user.db.rpc("request_account_deletion", { issuer: config.issuer });
  const parsedReq = requestSchema.safeParse(reqRes.data);
  if (reqRes.error || !parsedReq.success) {
    void recordOpsEvent("deletion", "request_account_deletion", {
      ok: false,
      severity: "critical",
      errorCode: reqRes.error?.code ?? "DELETE_REQUEST_FAILED",
    });
    return "Chưa tạo được yêu cầu xóa. Hãy thử lại sau ít phút.";
  }
  const { request_id, tracking_code } = parsedReq.data;
  const adminClient = client(config);

  // Step 2: Purge user-owned records in Supabase PostgreSQL (preserves shared lessons/questions).
  const purgeRes = await adminClient.rpc("execute_account_purge", {
    issuer: config.issuer,
    request_id,
  });
  if (purgeRes.error) {
    await adminClient.rpc("mark_deletion_step", {
      issuer: config.issuer,
      request_id,
      step_name: "failed",
      err_code: purgeRes.error.code ?? "DB_PURGE_FAILED",
    });
    void recordOpsEvent("deletion", "execute_account_purge", {
      ok: false,
      severity: "critical",
      errorCode: purgeRes.error.code ?? "DB_PURGE_FAILED",
    });
  }

  // Step 3: Delete Firebase Authentication identity using freshly re-authenticated idToken.
  const fbRes = await deleteFirebaseAccount(config, reauth.idToken);
  if (fbRes.ok) {
    await adminClient.rpc("mark_deletion_step", {
      issuer: config.issuer,
      request_id,
      step_name: "firebase_deleted",
    });
  } else {
    await adminClient.rpc("mark_deletion_step", {
      issuer: config.issuer,
      request_id,
      step_name: "failed",
      err_code: fbRes.errorCode ?? "FIREBASE_DELETE_FAILED",
    });
    void recordOpsEvent("deletion", "firebase_delete", {
      ok: false,
      severity: "critical",
      errorCode: fbRes.errorCode ?? "FIREBASE_DELETE_FAILED",
    });
  }

  // Note: No per-user Storage uploads exist in P0 (lesson-audio is shared content).
  await adminClient.rpc("mark_deletion_step", {
    issuer: config.issuer,
    request_id,
    step_name: "storage_cleaned",
  });

  if (!purgeRes.error && fbRes.ok) {
    void recordOpsEvent("deletion", "account_deleted", { ok: true });
  }

  jar.delete(sessionName);
  jar.delete(loginName);
  jar.delete(deleteLinkCookieName);
  jar.delete(reauthCookieName);
  const partial = purgeRes.error || !fbRes.ok ? "&dang-xu-ly=1" : "";
  redirect(`/dang-nhap?da-xoa=${encodeURIComponent(tracking_code)}${partial}`);
}
