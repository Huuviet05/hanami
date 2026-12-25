import { session } from "@/features/account/session";
import { recordOpsEvent } from "@/features/monitoring/logger";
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
  if (error) {
    void recordOpsEvent("progress", "heartbeat", {
      ok: false,
      severity: "error",
      httpStatus: 503,
      errorCode: error.code ?? "HEARTBEAT_FAILED",
    });
  }
  return new Response(null, { status: error ? 503 : 204 });
}
