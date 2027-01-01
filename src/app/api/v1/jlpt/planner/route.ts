import { z } from "zod";
import { session } from "@/features/account/session";
import { accepts } from "@/features/cards/request";
import { settings } from "@/lib/supabase/client";
import { rpc } from "@/features/jlpt/exam/repository";
import { catalog } from "@/features/study/model";
import { readiness } from "@/features/jlpt/readiness/model";
import type { Overview } from "@/features/jlpt/coach/plan";
import { courseFor } from "@/features/listening/course";

const account=z.uuid();
const version={account,revision:z.int().nonnegative(),today:z.iso.date()};
const input=z.discriminatedUnion("op",[
  z.strictObject({op:z.literal("read"),account}),
  z.strictObject({op:z.literal("readiness"),account}),
  z.strictObject({op:z.literal("stop"),...version}),
  z.strictObject({op:z.literal("save"),...version,target:z.iso.date(),
    weekdays:z.array(z.int().min(1).max(7)).min(1).max(7).refine(days=>new Set(days).size===days.length),
    minutes:z.int().min(1).max(240),skip:z.boolean()}),
]);
function reply(status:number,data:unknown={}) {
  return Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(req:Request) {
  if(!accepts(req)) return reply(403);
  if(Number(req.headers.get("content-length"))>1024) return reply(400);
  const parsed=input.safeParse(await req.json().catch(()=>null));
  if(!parsed.success) return reply(400);
  const env=settings();
  if(!env) return reply(503);
  try {
    const user=await session();
    if(!user) return reply(401);
    const {account,...cmd}=parsed.data;
    if(account!==user.id) return reply(403);
    const state=await rpc(user,env,cmd.op==="readiness"?{op:"read"}:cmd,"n3_planner");
    if(state.error) return reply(state.error==="conflict"?409:state.error==="invalid"?400:403);
    if(cmd.op==="readiness"){
      const overview=await rpc(user,env,{op:"overview"},"n3_timed");
      if(overview.error==="locked")return reply(423);
      if(overview.error || typeof state.today!=="string" || typeof state.zone!=="string")return reply(503);
      return reply(200,readiness(overview as unknown as Overview,state.today,state.zone));
    }
    if(cmd.op!=="read") return reply(200,state);
    const [catalogue,overview]=await Promise.all([
      user.db.rpc("catalog"),rpc(user,env,{op:"overview"},"n3_timed"),
    ]);
    if(overview.error==="locked") return reply(423);
    if(overview.error || catalogue.error) return reply(503);
    const rows=catalog.parse(catalogue.data).filter(x=>x.level==="N3");
    const {lessons}=courseFor(rows);
    const rest=rows.filter(r=>!lessons.some(l=>l.lesson_id===r.lesson_id));
    return reply(200,{state,overview,lessons:[...lessons,...rest].map(({lesson_id,title,completed,active})=>
      ({lesson_id,title,completed,active}))});
  } catch {return reply(503);}
}
