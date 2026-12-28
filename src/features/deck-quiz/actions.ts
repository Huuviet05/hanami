"use server";

import { randomUUID } from "node:crypto";
import { settings } from "@/lib/supabase/client";
import { session } from "@/features/account/session";
import { request, type Reply } from "./model";
import { loadPool } from "./repository";
import { play, readTicket } from "./engine";

const previewSecret = randomUUID();

export async function quizStep(payload: unknown): Promise<Reply> {
  const parsed = request.safeParse(payload);
  if (!parsed.success) return { error: "Lựa chọn không hợp lệ. Hãy thử lại." };
  const input = parsed.data;
  const user = await session();
  const ctx = { owner: user?.id ?? "guest", secret: settings()?.secret ?? previewSecret };
  const now = Date.now();
  const options = input.action === "start" ? input.config : readTicket(ctx, input.ticket, now)?.config;
  if (!options) return { error: "Bộ thẻ đã đổi hoặc lượt luyện đã hết hạn. Hãy tạo bài mới." };
  const pool = await loadPool(user, options.source);
  if (!pool) return { error: "Không mở được bộ thẻ. Hãy kiểm tra tài khoản và thử lại." };
  return play(ctx, input, pool, now);
}
