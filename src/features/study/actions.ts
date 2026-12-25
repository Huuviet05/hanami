"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireAccount, session } from "@/features/account/session";
import { bookmark, preferences, type Preferences, type Bookmark } from "./model";
export async function changePreferences(input: Preferences) {
  const { id, db } = await requireAccount();
  const parsed = preferences.safeParse(input);
  if (!parsed.success) return false;
  const { data } = await db
    .from("profiles")
    .update(parsed.data)
    .eq("user_id", id)
    .select("user_id")
    .maybeSingle();
  return !!data;
}
export async function savePosition(id: string, version: number, input: Bookmark) {
  const user = await session();
  const parsed = bookmark.safeParse(input);
  if (!user || !parsed.success || !z.uuid().safeParse(id).success || !Number.isSafeInteger(version))
    return null;
  const { step, position, line, sense } = parsed.data;
  const { data, error } = await user.db.rpc("save_bookmark", {
    attempt_id: id,
    expected: version,
    step_no: step,
    position_no: position,
    read_line: line ?? null,
    sense: sense ?? null,
  });
  return error?.message.includes("STALE_BOOKMARK") ? "stale" : data;
}
export async function finish(id: string) {
  const { db } = await requireAccount();
  const { error } = await db.rpc("finish_reading", { attempt_id: id });
  if (error) return "Chưa thể kết thúc bài. Hãy kiểm tra các bước bắt buộc.";
  redirect("/luot-hoc/" + id);
}
export async function report(id: string, line: string) {
  const { db } = await requireAccount();
  if (!z.uuid().safeParse(id).success || !z.string().max(80).safeParse(line).success) return false;
  return !(await db.rpc("report_audio", { attempt_id: id, line_id: line })).error;
}
