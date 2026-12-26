"use server";

import { revalidatePath } from "next/cache";
import { session } from "@/features/account/session";
import { history, identity, presetCommand, receipt, suspension, undo } from "./model";

function refresh() {
  for (const path of ["/bo-the", "/on-the", "/", "/thong-ke"]) revalidatePath(path);
}
function conflict(data: unknown) {
  return !!data && typeof data === "object" && "conflict" in data;
}

export async function savePreset(input: unknown) {
  const parsed = presetCommand.safeParse(input);
  const user = await session();
  if (!parsed.success || !user) return "Kiểm tra tên và mục tiêu từ 70% đến 97%.";
  const { data, error } = await user.db.rpc("save_review_preset", { payload: parsed.data });
  if (error?.code === "23505") return "Bạn đã dùng tên này. Hãy chọn tên khác.";
  if (conflict(data)) return "Cấu hình đã đổi trên thiết bị khác. Tải lại để xem các bộ mới nhất.";
  if (error || !data) return "Chưa lưu được cấu hình. Thử lại sau.";
  refresh();
  return null;
}

export async function getHistory(card_id: string) {
  const user = await session();
  if (!user || !identity.shape.card_id.safeParse(card_id).success) return null;
  const { data, error } = await user.db.rpc("card_history", { payload: { card_id } });
  return error ? null : (history.safeParse(data).data ?? null);
}

export async function undoGrade(input: unknown) {
  const parsed = undo.safeParse(input);
  const user = await session();
  if (!parsed.success || !user) return "stale";
  const { data, error } = await user.db.rpc("undo_review", { payload: parsed.data });
  if (conflict(data)) return "stale";
  if (error || !data || typeof data !== "object" || !("result" in data)) return "retry";
  const result = receipt.safeParse(data.result);
  if (!result.success) return "retry";
  refresh();
  return "ok";
}

export async function suspendCard(input: unknown) {
  const parsed = suspension.safeParse(input);
  const user = await session();
  if (!parsed.success || !user) return false;
  const { data, error } = await user.db.rpc("suspend_card", { payload: parsed.data });
  if (error || !data || typeof data !== "object" || !("ok" in data) || data.ok !== true) return false;
  refresh();
  return true;
}
