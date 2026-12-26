import { z } from "zod";
import { session } from "@/features/account/session";
import { JLPT_LEVELS } from "@/features/content/shared/types";
import { wordSetCardsResponseSchema } from "@/features/word-sets/model";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };

const querySchema = z.object({
  query: z.string().trim().max(120).optional(),
  level: z.enum(JLPT_LEVELS).optional(),
  collection_name: z.string().trim().min(1).max(120).optional(),
  edition: z.string().trim().min(1).max(60).optional(),
  unit_number: z.number().int().positive().max(9999).optional(),
  group_name: z.string().trim().min(1).max(120).optional(),
  has_lesson: z.boolean().optional(),
  lesson_number: z.number().int().positive().max(9999).nullable().optional(),
  limit: z.number().int().min(1).max(200).optional(),
});

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401, headers });

  const url = new URL(request.url);
  const rawUnit = url.searchParams.get("unit_number");
  const rawLesson = url.searchParams.get("lesson_number");
  const rawLimit = url.searchParams.get("limit");
  const hasLesson = url.searchParams.has("lesson_number");

  const parsedQuery = querySchema.safeParse({
    query: url.searchParams.get("q") || url.searchParams.get("query") || undefined,
    level: url.searchParams.get("level") || undefined,
    collection_name: url.searchParams.get("collection_name") || undefined,
    edition: url.searchParams.get("edition") || undefined,
    unit_number: rawUnit ? Number(rawUnit) : undefined,
    group_name: url.searchParams.get("group_name") || undefined,
    has_lesson: hasLesson,
    lesson_number: hasLesson ? (rawLesson === "" || rawLesson === "null" ? null : Number(rawLesson)) : undefined,
    limit: rawLimit ? Number(rawLimit) : undefined,
  });

  if (!parsedQuery.success) {
    return Response.json(
      { code: "INVALID_QUERY", message_vi: "Tham số tìm kiếm bộ từ chưa hợp lệ." },
      { status: 400, headers },
    );
  }

  const p = parsedQuery.data;
  const payload: Record<string, unknown> = { limit: p.limit ?? 100 };
  if (p.query) payload.query = p.query;
  if (p.level) payload.level = p.level;
  if (p.collection_name) payload.collection_name = p.collection_name;
  if (p.edition) payload.edition = p.edition;
  if (p.unit_number !== undefined) payload.unit_number = p.unit_number;
  if (p.group_name) payload.group_name = p.group_name;
  if (p.has_lesson) payload.lesson_number = p.lesson_number ?? null;

  const { data, error } = await user.db.rpc("get_word_set_cards", {
    payload: payload as unknown as Json,
  });
  const parsed = wordSetCardsResponseSchema.safeParse(data);
  if (error || !parsed.success) {
    return Response.json(
      { code: "WORD_SET_CARDS_FAILED", message_vi: "Chưa tải được thẻ từ vựng." },
      { status: 503, headers },
    );
  }
  return Response.json(parsed.data, { headers });
}
