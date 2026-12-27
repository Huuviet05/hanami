import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { operation } from "@/features/private-library/catalog";
import { change } from "@/features/private-library/sharing-server";

export async function POST(req: Request) {
  if (
    req.headers.get("origin") !== settings()?.origin ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length")) > 4096) return new Response(null, { status: 413 });
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const cmd = operation.safeParse(await req.json().catch(() => null));
  if (!cmd.success) return new Response(null, { status: 400 });
  const result = await change(user, cmd.data).catch(() => null);
  return Response.json(result, {
    status: !result ? 404 : typeof result === "object" && "error" in result ? 409 : 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
