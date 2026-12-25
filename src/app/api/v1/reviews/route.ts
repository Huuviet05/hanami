import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { event, receipt } from "@/features/cards/model";
import { accepts } from "@/features/cards/request";
import { advance } from "@/features/cards/fsrs";
import { recordOpsEvent } from "@/features/monitoring/logger";
import type { Json } from "@/lib/supabase/database";

function outcome(data: Json) {
  if (!data || typeof data !== "object") return null;
  if ("conflict" in data) {
    return Response.json(data, {
      status: 409,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if ("result" in data) {
    return Response.json(receipt.parse(data.result), {
      headers: { "Cache-Control": "private, no-store" },
    });
  }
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
  if (snapshot.error) {
    const httpStatus = snapshot.error.code === "42501" ? 403 : 503;
    const incident_code = await recordOpsEvent("review", "review_snapshot", {
      ok: false,
      severity: httpStatus >= 500 ? "critical" : "warn",
      httpStatus,
      errorCode: snapshot.error.code ?? "REVIEW_SNAPSHOT_FAILED",
    });
    return Response.json(
      { code: "REVIEW_FAILED", incident_code },
      { status: httpStatus, headers: { "Cache-Control": "private, no-store" } },
    );
  }
  const done = outcome(snapshot.data);
  if (done) {
    if (done.status === 200) void recordOpsEvent("review", "review_commit", { ok: true });
    return done;
  }
  const change: Json = JSON.parse(JSON.stringify(advance(snapshot.data, payload.rating)));
  const committed = await user.db.rpc("review_step", {
    payload: { ...payload, change, issuer: config.issuer },
  });
  const res = outcome(committed.data);
  if (res) {
    if (res.status === 200) void recordOpsEvent("review", "review_commit", { ok: true });
    return res;
  }
  const httpStatus = committed.error?.code === "42501" ? 403 : 503;
  const incident_code = await recordOpsEvent("review", "review_commit", {
    ok: false,
    severity: httpStatus >= 500 ? "critical" : "warn",
    httpStatus,
    errorCode: committed.error?.code ?? "REVIEW_COMMIT_FAILED",
  });
  return Response.json(
    { code: "REVIEW_FAILED", incident_code },
    { status: httpStatus, headers: { "Cache-Control": "private, no-store" } },
  );
}
