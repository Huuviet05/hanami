"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccount } from "@/features/account/session";

export async function retryLesson(code: string) {
  const { db } = await requireAccount();
  if (!z.string().min(1).max(80).safeParse(code).success) return "Mã bài không hợp lệ.";
  const { data, error } = await db.rpc("retry_lesson", { code });
  if (error || !data) return "Chưa thể tạo lượt kiểm tra mới. Vui lòng thử lại.";
  redirect("/luot-hoc/" + data);
}
