import { session } from "@/features/account/session";
import { save, saved } from "@/features/cards/model";
import { accepts } from "@/features/cards/request";

export async function POST(request: Request) {
  if (!accepts(request)) return new Response(null, { status: 403 });
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const owner = request.headers.get("x-hanami-owner");
  if (owner !== null && owner !== user.id) return new Response(null, {status:403});
  const input = save.safeParse(await request.json().catch(() => null));
  if (!input.success) return new Response(null, { status: 400 });
  const { data, error } = await user.db.rpc("save_note", { payload: input.data });
  const result = saved.safeParse(data);
  if (error || !result.success) return new Response(null, { status: error?.code === "42501" ? 403 : 503 });
  return Response.json(result.data, {
    status: result.data.duplicate || "id" in input.data ? 200 : 201,
    headers: { "Cache-Control": "private, no-store" },
  });
}
