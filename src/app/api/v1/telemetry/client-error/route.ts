import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { recordOpsEvent } from "@/features/monitoring/logger";

const clientErrorSchema = z.strictObject({
  category: z.enum(["audio", "content", "review", "progress", "quiz", "sync"]),
  operation: z.enum([
    "audio_playback",
    "image_load",
    "review_submit",
    "bookmark_save",
    "quiz_answer_save",
    "quiz_submit",
    "heartbeat",
  ]),
  error_code: z
    .string()
    .regex(/^[A-Z0-9_]{2,48}$/)
    .default("CLIENT_ERROR"),
});

export async function POST(request: Request) {
  if (!accepts(request)) return new Response(null, { status: 403 });
  const user = await session();
  if (!user) return new Response(null, { status: 401 });
  const parsed = clientErrorSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const incident_code = await recordOpsEvent(parsed.data.category, parsed.data.operation, {
    ok: false,
    severity: "error",
    errorCode: parsed.data.error_code,
    meta: { source: "browser" },
  });
  return Response.json(
    { logged: true, incident_code },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
