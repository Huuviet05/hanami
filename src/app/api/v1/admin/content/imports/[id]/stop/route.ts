import { z } from "zod";
import { session } from "@/features/account/session";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  if (user.role !== "admin") return new Response(null, { status: 403 });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 400 });
  const { data, error } = await user.db.rpc("stop_content_import", { p_batch_id: id });
  if (error || !data) return Response.json({ code: "STOP_FAILED" }, { status: 409 });
  return Response.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
