import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { z } from "zod";

export async function POST(request: Request) {
  if (
    request.headers.get("origin") !== settings()?.origin ||
    request.headers.get("content-type") !== "application/json"
  )
    return new Response(null, { status: 403 });
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const parsed = z
    .number()
    .int()
    .min(1)
    .max(15)
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { error } = await user.db.rpc("heartbeat", { seconds: parsed.data });
  return new Response(null, { status: error ? 503 : 204 });
}
