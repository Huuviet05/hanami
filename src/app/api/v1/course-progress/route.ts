import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { course } from "@/features/word-sets/course-data";
import { choices, dueTime, type Review } from "@/features/word-sets/course-review";
import { syncCommand, syncResult } from "@/features/word-sets/course-sync";
import type { Json } from "@/lib/supabase/database";

const terms = course.contents.flatMap(course.wordsFor);
const byId = new Map(terms.map(t => [t.id, t]));
const positions = new Set(terms.map(t => [t.level, t.unit, t.stt].join("/")));
const headers = { "Cache-Control": "private, no-store" };
const fail = (status: number) => new Response(null, { status, headers });

function valid(id: string, value: Review) {
  const t = byId.get(id);
  const s = value.schedule;
  return t && t.level === value.level && t.stt === value.stt && t.unit === value.unit &&
    s.state > 0 && s.reps > 0 && s.lapses >= 0 && s.stability > 0 && s.difficulty >= 1 && s.difficulty <= 10 &&
    s.scheduled_days >= 0 && s.learning_steps >= 0 && dueTime(value) >= Date.parse(s.last_review);
}

export async function POST(request: Request) {
  if (!accepts(request)) return fail(403);
  const user = await session();
  if (!user) return fail(401);
  if (Number(request.headers.get("content-length")) > 2_000_000) return fail(413);
  const parsed = syncCommand.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail(400);
  const cmd = parsed.data;
  // A stale tab must never send the old account's cached reviews to a new session.
  if (cmd.owner !== user.id) return fail(403);
  if ("last" in cmd && cmd.last && !positions.has(cmd.last)) return fail(400);
  if ("id" in cmd && !byId.has(cmd.id)) return fail(400);
  if (cmd.action === "import" && Object.entries(cmd.cards).some(([id, value]) => !valid(id, value))) return fail(400);

  let payload: Json = cmd;
  if (cmd.action === "grade") {
    if (cmd.before && !valid(cmd.id, cmd.before)) return fail(400);
    // SQL checks the previous schedule and revision in the same transaction as the write.
    const after = choices(byId.get(cmd.id)!, cmd.before ?? undefined, Date.now())[cmd.rating - 1].entry;
    payload = { ...cmd, after };
  }
  const { data, error } = await user.db.rpc("sync_course_progress", { payload });
  if (error) return fail(error.code === "42501" ? 401 : 503);
  const result = syncResult.safeParse(data);
  if (!result.success) return fail(503);
  return Response.json(result.data, { headers });
}
