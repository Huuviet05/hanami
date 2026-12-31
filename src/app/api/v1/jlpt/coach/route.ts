import { z } from "zod";
import { session } from "@/features/account/session";
import { settings } from "@/lib/supabase/client";
import { course } from "@/features/word-sets/course-data";
import { accepts } from "@/features/cards/request";
import { lookupWords } from "@/features/jlpt/review/lexicon";
import { rpc } from "@/features/jlpt/exam/repository";
import { isKind, plan, type Kind, type Overview, type Drill } from "@/features/jlpt/coach/plan";
import { material } from "@/features/jlpt/coach/repository";

const account=z.uuid(), id=z.uuid(), revision=z.int().positive(), index=z.int().min(0).max(101);
const term=z.string().trim().min(1).max(60).regex(/^[^\p{Cc}]+$/u);
const input=z.discriminatedUnion("op",[
  z.strictObject({account,op:z.literal("overview")}),
  z.strictObject({account,op:z.literal("start"),kind:z.custom<Kind>(isKind),source_id:id,limit:z.int().min(1).max(5).optional()}),
  z.strictObject({account,id,op:z.literal("read")}),
  z.strictObject({account,id,op:z.literal("discard"),revision}),
  z.strictObject({account,id,revision,op:z.enum(["save","finish"]),activity:z.array(z.int().min(0).max(7200000)).length(1).optional(),marks:z.array(z.int().min(0).max(4)).min(1).max(5)}),
  z.strictObject({account,id,op:z.literal("asset"),name:z.string().regex(/^[a-f0-9]{16}\.(mp3|png)$/)}),
  z.strictObject({account,id,index,op:z.literal("solutions")}),
  z.strictObject({account,id,index,op:z.literal("lookup"),surface:term,reading:term.optional(),lemma:term.optional()}),
]);
const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
const reply=(status:number,value:unknown={})=>Response.json(value,{status,headers});
const reject=(reason:unknown)=>reply(reason==="locked"?423:reason==="conflict"?409:
  reason==="missing"?404:reason==="invalid"?400:403);

export async function POST(req:Request) {
  const env=settings();
  if (!env) return reply(503);
  if (!accepts(req)) return reply(403);
  if (Number(req.headers.get("content-length"))>2048) return reply(400);
  const parsed=input.safeParse(await req.json().catch(()=>null));
  if (!parsed.success) return reply(400);
  const {account,...cmd}=parsed.data;
  try {
    const user=await session();
    if (!user) return reply(401);
    if (user.id!==account) return reply(403);
    if (cmd.op==="overview" || cmd.op==="start") {
      const snapshot=await rpc(user,env,{op:"overview"},"n3_coach");
      if (snapshot.error) return reject(snapshot.error);
      if (cmd.op==="overview") return reply(200,snapshot);
      // The client can request a type, never supply a period, key or list of items.
      const spec=plan(snapshot as unknown as Overview,cmd.kind,cmd.source_id,cmd.limit);
      if (!spec) return reply(404);
      const {items,solution,choices}=await material(env,spec);
      const drill=await rpc(user,env,{op:"create",...spec,solution,choices},"n3_coach");
      return drill.error ? reject(drill.error) : reply(200,{drill,items});
    }
    const query=cmd.op==="asset" || cmd.op==="lookup" || cmd.op==="solutions" ? {op:"read",id:cmd.id} : cmd;
    const result="activity" in query && query.activity
      ? await rpc(user,env,{...query,mode:"drill",activity:query.activity},"n3_timed")
      : await rpc(user,env,query,"n3_coach");
    if (result.error) return reject(result.error);
    if (cmd.op==="discard" || cmd.op==="save" || cmd.op==="finish") return reply(200,result);
    const drill=result as unknown as Drill;
    if ("index" in cmd && (drill.status!=="done" || !drill.key || !drill.positions.includes(cmd.index))) return reply(403);
    const {items,archive,solution,edition,book}=await material(env,drill);
    if (drill.edition!==edition || (drill.status==="done" && drill.key?.join()!==solution.join())) return reply(409);
    if (cmd.op==="asset") {
      if (!items.some(i=>i.sound===cmd.name || i.images?.includes(cmd.name))) return reply(403);
      const blob=await book.asset(cmd.name);
      return new Response(blob,{headers:{...headers,"Content-Type":blob.type}});
    }
    if (cmd.op==="solutions") return reply(200,[archive[cmd.index]]);
    if (cmd.op==="lookup") return reply(200,lookupWords(course.search,cmd,archive[cmd.index].words));
    return reply(200,{drill,items});
  } catch { return reply(503); }
}
