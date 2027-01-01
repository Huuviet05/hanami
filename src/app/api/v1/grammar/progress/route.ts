import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { grammarCatalog } from "@/features/grammar/data";
import { grammarSyncCommandSchema, grammarSyncResultSchema } from "@/features/grammar/sync";
import type { Json } from "@/lib/supabase/database";

const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => new Response(null, { status, headers });

export async function POST(request: Request) {
  if (!accepts(request)) return fail(403);
  const user = await session();
  if (!user) return fail(401);
  if (Number(request.headers.get("content-length")) > 512_000) return fail(413);

  const parsed = grammarSyncCommandSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const cmd = parsed.data;
  if (cmd.owner !== user.id) return fail(403);

  if ("id" in cmd && !grammarCatalog.byId.has(cmd.id)) return fail(400);
  if ("last" in cmd && cmd.last && !grammarCatalog.byId.has(cmd.last)) return fail(400);
  if (cmd.action === "import") {
    const keys = Object.keys(cmd.items);
    if (keys.length > grammarCatalog.totalCount || keys.some((id) => !grammarCatalog.byId.has(id))) {
      return fail(400);
    }
  }

  const { data, error } = await user.db.rpc("sync_grammar_progress", {
    payload: cmd as unknown as Json,
  });
  if (error) return fail(error.code === "42501" ? 401 : 503);
  const result = grammarSyncResultSchema.safeParse(data);
  if (!result.success) return fail(503);
  return Response.json(result.data, { headers });
}
