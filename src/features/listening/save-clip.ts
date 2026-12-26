"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { session } from "@/features/account/session";

const clip = z.strictObject({
  deck: z.uuid(), code: z.string().regex(/^LES-N3-0(0[1-9]|10)$/),
  revision: z.int().positive(), line: z.string().min(1).max(80),
  sense: z.string().min(1).max(80).optional(), at_ms: z.int().min(0).max(3600000),
});
export async function saveClip(input: z.infer<typeof clip>) {
  const params = clip.safeParse(input);
  const user = await session();
  if (!params.success || !user) return null;
  const { data, error } = await user.db.rpc("subtitle_clip", { payload: { action: "save", ...params.data } });
  const saved = z.object({ added: z.boolean(), id: z.uuid() }).safeParse(data);
  if (!saved.success || error) return null;
  revalidatePath("/bo-the");
  revalidatePath("/on-the");
  revalidatePath("/");
  return saved.data.added ? "Đã lưu thẻ kèm đoạn nghe." : "Đã có thẻ. Đoạn nghe đã được liên kết, lịch ôn vẫn giữ nguyên.";
}
