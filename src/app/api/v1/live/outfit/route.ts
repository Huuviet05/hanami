import {z} from "zod";
import {session} from "@/features/account/session";
import {accountOutfit,preference} from "@/features/live-quiz/outfit-store";
import {settings} from "@/lib/supabase/client";

const input=z.strictObject({account:z.uuid(),change:preference.optional()});
const reply=(status:number,data:unknown={})=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
  const env=settings();
  if(!env)return reply(503);
  if(request.headers.get("origin")!==env.origin)return reply(403);
  if(!request.headers.get("content-type")?.startsWith("application/json")||
     Number(request.headers.get("content-length"))>512)return reply(400);
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if(!parsed.success)return reply(400);
  try{
    const member=await session();
    if(!member)return reply(401);
    // A stale tab must not change the new user's preferences after an account switch.
    if(member.id!==parsed.data.account)return reply(403);
    const result=await accountOutfit(member,parsed.data.change);
    return result?reply(200,result):reply(503);
  }catch{return reply(503);}
}
