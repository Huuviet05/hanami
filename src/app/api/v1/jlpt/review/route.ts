import { course } from "@/features/word-sets/course-data";
import { lookupWords } from "@/features/jlpt/review/lexicon";
import { z } from "zod";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { mistake, rpc } from "@/features/jlpt/exam/repository";
import { type Run } from "@/features/jlpt/exam/model";
import { storedSolutions } from "@/features/jlpt/session/storage";

const id = z.uuid();
const account = id;
const index = z.int().min(0).max(101);
const term = z.string().trim().min(1).max(60).regex(/^[^\p{Cc}]+$/u);
const input = z.discriminatedUnion("op", [
  z.strictObject({ account, op: z.literal("errors") }),
  z.strictObject({ account, id, index, op: z.literal("lookup"), surface:term, lemma:term.optional(), reading:term.optional() }),
  z.strictObject({ account, id, op: z.literal("solutions"), index: index.optional() }),
  z.strictObject({ account, id, index, reveal: z.boolean(), op: z.literal("question") }),
  z.strictObject({ account, id, index, op: z.literal("retry"), mark: z.int().min(1).max(4), revision: z.int().nonnegative() }),
]);
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number, body: unknown = {}) => Response.json(body, { status, headers });

export async function POST(req: Request) {
  const env = settings();
  if (!env) return reply(503);
  if (req.headers.get("origin") !== env.origin) return reply(403);
  if (!req.headers.get("content-type")?.startsWith("application/json") ||
      Number(req.headers.get("content-length")) > 2048) return reply(400);
  const parsed = input.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return reply(400);
  const { account, ...cmd } = parsed.data;
  try {
    const user = await session();
    if (!user) return reply(401);
    if (user.id !== account) return reply(403);
    if (cmd.op === "errors" || cmd.op === "retry") {
      const data = await rpc(user, env, cmd, "n3_review");
      if (data.error) return reply(data.error === "conflict" ? 409 : data.error === "missing" ? 404 :
        data.error === "invalid" ? 400 : 403);
      return reply(200, data);
    }
    // Read again on every request. The exam RPC enforces ownership and the same-period lock.
    const data = await rpc(user, env, { op: "read", id: cmd.id });
    if (data.error || data.status !== "done" || !Array.isArray(data.key)) return reply(403);
    const run = data as unknown as Run;
    if (cmd.op === "question") {
      const row = await mistake(env, run, cmd.index);
      if (!row) return reply(404);
      return reply(200, cmd.reveal ? { ...row, correct: run.key![cmd.index] } : { item: row.item });
    }
    if (cmd.op === "lookup") {
      if (!run.key?.[cmd.index]) return reply(404);
      const rows = await storedSolutions(env,run);
      return reply(200, lookupWords(course.search,cmd,rows[cmd.index].words));
    }
    const rows = await storedSolutions(env, run);
    if (cmd.index === undefined) return reply(200, rows);
    return rows[cmd.index] ? reply(200, [rows[cmd.index]]) : reply(404);
  } catch { return reply(503); }
}
