import { z } from "zod";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { media, prepare, questions, rpc } from "@/features/jlpt/exam/repository";
import { periods, type Run } from "@/features/jlpt/exam/model";
import type { Session } from "@/features/jlpt/session/cache";

const id = z.uuid();
const account = id;
const revision = z.int().positive();
const activity=z.array(z.int().min(0).max(7200000)).max(39).optional();
const input = z.discriminatedUnion("op", [
  z.strictObject({ account, op: z.literal("list"), offset: z.int().min(0).max(1000000) }),
  z.strictObject({ account, op: z.literal("start"), speaker: z.literal(true),
    period: z.custom<Session>(v => periods.includes(v as Session)) }),
  z.strictObject({ account, id, op: z.literal("read") }),
  z.strictObject({ account, id, op: z.literal("asset"), name: z.string().regex(/^[a-f0-9]{16}\.(mp3|png)$/) }),
  z.strictObject({ account, id, revision, activity, op: z.enum(["finish", "next", "advance", "fault", "incident", "abort"]) }),
  z.strictObject({ account, id, revision, activity, op: z.literal("save"), pos: z.int().min(0).max(101),
    marks: z.array(z.int().min(0).max(4)).min(1).max(39), flags: z.array(z.int().min(0).max(101)).max(39),
    checkpoint: z.int().min(0).max(300) }),
]);
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number, body: unknown = {}) => Response.json(body, { status, headers });

export async function POST(req: Request) {
  const arrived = performance.now();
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
    const timed=("activity" in cmd && cmd.activity?.length && ["save","advance","finish"].includes(cmd.op));
    const payload = cmd.op === "start" ? { ...cmd, ...await prepare(env, cmd.period) }
      : cmd.op === "asset" ? { op: "read", id: cmd.id } : cmd;
    const dispatched = performance.now();
    const data = timed ? await rpc(user,env,{...cmd,mode:"exam"},"n3_timed") : await rpc(user,env,payload);
    const returned = performance.now();
    if (data.error) return reply(data.error === "conflict" ? 409 : data.error === "missing" ? 404 :
      data.error === "invalid" ? 400 : 403);
    if (cmd.op === "list") return reply(200, data);
    const run = data as unknown as Run;
    if (cmd.op === "asset") {
      const blob = await media(env, run, cmd.name);
      return blob ? new Response(blob, { headers: { ...headers, "Content-Type": blob.type } }) : reply(403);
    }
    const items = cmd.op === "read" || cmd.op === "start" || cmd.op === "next" || run.status === "done"
      ? await questions(env, run) : undefined;
    // The database timestamp lies inside the RPC, not halfway through loading
    // a paper. Report only the time spent before and after that RPC.
    const timing = {
      before: Math.round(dispatched - arrived),
      after: Math.round(performance.now() - returned),
    };
    return reply(200, { run, items, timing });
  } catch { return reply(503); }
}
