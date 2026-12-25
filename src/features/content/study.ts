"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/features/account/session";

export async function begin(code: string) {
  const { db } = await requireAccount();
  if (!z.string().max(80).safeParse(code).success) return "Mã bài không hợp lệ.";
  const { data, error } = await db.rpc("start_lesson", { code });
  if (error || !data) return "Chưa thể mở bài này. Vui lòng thử lại.";
  redirect("/luot-hoc/" + data);
}
export async function submit(id: string, _: string, form: FormData) {
  const { db } = await requireAccount();
  if (!z.uuid().safeParse(id).success) return "Không tìm thấy lượt học.";
  const responses = Object.fromEntries(
    [...form].filter(([name]) => name.startsWith("q:")).map(([key, value]) => [key.slice(2), String(value)]),
  );
  const { error } = await db.rpc("submit_attempt", { attempt_id: id, responses });
  if (error) return "Chưa ghi nhận câu trả lời. Hãy tải lại để kiểm tra lượt học.";
  redirect("/luot-hoc/" + id);
}
