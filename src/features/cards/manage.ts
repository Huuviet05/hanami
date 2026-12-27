"use server";
import { revalidatePath } from "next/cache";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { clips, cloze, counts, operation, purgeRequest } from "./operations";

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
  if (error?.code === "23505") return { error: "new_name" in cmd ? "Đã có bộ cùng tên tại đây. Hãy đổi tên hoặc chọn bộ đã có." : "Đã có mẫu thẻ này trong thư viện." };
  if (data && typeof data === "object" && "conflict" in data)
    return { error: "Thư viện đã thay đổi. Tải lại trang rồi xem lại lựa chọn." };
  const result = counts.safeParse(data);
  if (error || !result.success) return { error: "Chưa lưu được. Kiểm tra dữ liệu, số nhãn và bộ đích." };
  for (const path of ["/bo-the", "/on-the", "/", "/thong-ke"]) revalidatePath(path);
  return { result: result.data };
}

export async function purgeCards(input:unknown) {
  const parsed=purgeRequest.safeParse(input);
  const issuer=settings()?.issuer;
  if(!parsed.success||!issuer)return {error:"Kiểm tra phạm vi và xác nhận xóa."};
  const user=await session();
  if(!user)return {error:"Đăng nhập lại để quản lý thùng rác."};
  const {data,error}=await user.db.rpc("purge_trashed_cards",{payload:{...parsed.data,issuer}});
  if(error?.code==="40001"||(data&&typeof data==="object"&&"conflict" in data))
    return {error:"Danh sách đã thay đổi. Tải lại trang và kiểm tra các thẻ trước khi xóa."};
  if(error||counts.safeParse(data).data?.changed!==parsed.data.count)
    return {error:"Chưa xác nhận được kết quả. Tải lại trang và kiểm tra thùng rác."};
  for(const path of ["/bo-the","/on-the","/","/thong-ke"]) revalidatePath(path);
  return {error:null};
}
