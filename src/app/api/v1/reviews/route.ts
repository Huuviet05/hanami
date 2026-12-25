import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { event, receipt } from "@/features/cards/model";
import { accepts } from "@/features/cards/request";
import { advance } from "@/features/cards/fsrs";
import type { Json } from "@/lib/supabase/database";

function outcome(data: Json) {
  if (!data || typeof data !== "object") return null;
  if ("conflict" in data) return Response.json(data, { status: 409 });
  if ("result" in data) return Response.json(receipt.parse(data.result));
  return null;
}
export async function POST(request: Request) {
  const config = settings();
  if (!config || !accepts(request)) return new Response(null, { status: 403 });
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const parsed = event.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const payload = parsed.data;
  const snapshot = await user.db.rpc("review_step", { payload });
  if (snapshot.error) return new Response(null, { status: snapshot.error.code === "42501" ? 403 : 503 });
  const done = outcome(snapshot.data);
  if (done) return done;
  const change: Json = JSON.parse(JSON.stringify(advance(snapshot.data, payload.rating)));
  const committed = await user.db.rpc("review_step", {
    payload: { ...payload, change, issuer: config.issuer },
  });
  return (
    outcome(committed.data) ?? new Response(null, { status: committed.error?.code === "42501" ? 403 : 503 })
  );
}
