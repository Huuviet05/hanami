import "server-only";
import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { z } from "zod";
import { serverDb } from "@/lib/supabase/client";
import { editorial } from "./model";

const account = z.object({
  id: z.uuid(),
  email: z.string(),
  role: z.enum(["learner", "teacher", "editor", "admin"]),
});
export const session = cache(async () => {
  const db = await serverDb();
  if (!db) return null;
  const { data, error } = await db.rpc("current_account");
  if (error) throw new Error("Không thể xác minh phiên tài khoản.");
  const parsed = account.safeParse(data);
  return parsed.success ? { db, ...parsed.data } : null;
});
export async function requireAccount(access: "member" | "staff" | "admin" = "member") {
  const user = await session();
  if (!user) redirect("/dang-nhap");
  if ((access === "staff" && !editorial(user.role)) || (access === "admin" && user.role !== "admin"))
    notFound();
  return user;
}
export async function profile(user: NonNullable<Awaited<ReturnType<typeof session>>>) {
  const { data, error } = await user.db.from("profiles").select("*").eq("user_id", user.id).maybeSingle();
  if (error) throw new Error("Không thể đọc mục tiêu học tập.");
  return data;
}
