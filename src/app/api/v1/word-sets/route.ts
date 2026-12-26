import { session } from "@/features/account/session";
import { JLPT_LEVELS } from "@/features/content/shared/types";
import { wordSetOverviewSchema } from "@/features/word-sets/model";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });

  const url = new URL(request.url);
  const rawLevel = url.searchParams.get("level");
  const level = rawLevel && (JLPT_LEVELS as readonly string[]).includes(rawLevel) ? rawLevel : null;

  const { data, error } = await user.db.rpc("list_word_sets", {
    filters: (level ? { level } : {}) as unknown as Json,
  });
  const parsed = wordSetOverviewSchema.safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "WORD_SETS_FAILED", message_vi: "Chưa tải được danh sách bộ từ vựng." },
      { status: 503, headers },
    );
  }
  return Response.json(parsed.data, { headers });
}
