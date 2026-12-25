import { z } from "zod";
import { session } from "@/features/account/session";
import { getQueue } from "@/features/cards/repository";

export async function GET(request: Request) {
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const params = z
    .object({ limit: z.coerce.number().int().min(1).max(100).default(20), deck_id: z.uuid().optional() })
    .safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!params.success) return new Response(null, { status: 400 });
  const data = await getQueue(user, params.data.limit, params.data.deck_id);
  return data
    ? Response.json(data, { headers: { "Cache-Control": "private, no-store" } })
    : new Response(null, { status: 503 });
}
