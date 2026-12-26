import "server-only";
import { z } from "zod";
import { settings } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import type { session } from "@/features/account/session";
import { partBytes } from "./captions";
import { item, pathFor, summary } from "./model";

export type Member = NonNullable<Awaited<ReturnType<typeof session>>>;
export const bucket = "private-library";
export async function library(user: Member, payload: Record<string, Json | undefined>) {
  const { data, error } = await user.db.rpc("library_action", {
    payload: { ...payload, issuer: settings()?.issuer },
  });
  if (error) throw Error("Chưa thể cập nhật thư viện.");
  return data;
}
export async function list(user: Member) {
  return z.array(summary).parse(await library(user, { action: "list" }));
}
export async function getSource(user: Member, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  return item.nullable().parse(await library(user, { action: "get", id }));
}
export async function removeSource(user: Member, id: string, action: "delete" | "cancel") {
  const current = await library(user, { action, id });
  if (!current) return;
  const { bytes } = z.object({ bytes: z.int().nonnegative() }).parse(current);
  if (bytes) {
    const paths = Array.from({ length: Math.ceil(bytes / partBytes) }, (_, i) => pathFor(id, i));
    const { error } = await user.db.storage.from(bucket).remove(paths);
    if (error) throw Error("Chưa xóa hết tệp.");
  }
  await library(user, { action: "removed", id });
}
export async function part(user: Member, id: string, index: number) {
  const { data, error } = await user.db.storage.from(bucket).download(pathFor(id, index));
  if (!data || error) throw Error("Tải lại phần bị thiếu.");
  return Buffer.from(await data.arrayBuffer());
}
