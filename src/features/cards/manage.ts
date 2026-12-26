"use server";
import { revalidatePath } from "next/cache";
import { session } from "@/features/account/session";
import { clips, cloze, counts, operation } from "./operations";

export async function recordings() {
  const user = await session();
  if (!user) return [];
  const { data } = await user.db.rpc("card_resources", { payload: {} });
  return clips.safeParse(data).data ?? [];
}

export async function manage(input: unknown) {
  const parsed = operation.safeParse(input);
  const user = await session();
  if (!user || !parsed.success) return { error: "Kiểm tra dữ liệu hoặc đăng nhập lại." };
  const cmd = parsed.data;
  let payload;
  if (cmd.action === "template" && cmd.kind === "cloze") {
    const fields = cloze(cmd.marked);
    if (!fields) return { error: "Đánh dấu một hoặc hai chỗ trống bằng [[…]]." };
    payload = { ...cmd, ...fields };
  } else payload = cmd;
  const { data, error } = await user.db.rpc("manage_notes", { payload });
  if (error?.code === "23505") return { error: "Đã có mẫu thẻ này trong thư viện." };
  if (data && typeof data === "object" && "conflict" in data)
    return { error: "Thư viện đã thay đổi. Tải lại trang rồi xem lại lựa chọn." };
  const result = counts.safeParse(data);
  if (error || !result.success) return { error: "Chưa lưu được. Kiểm tra dữ liệu, số nhãn và bộ đích." };
  for (const path of ["/bo-the", "/on-the", "/", "/thong-ke"]) revalidatePath(path);
  return { result: result.data };
}
