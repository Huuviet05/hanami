import {session} from "@/features/account/session";
import {settings} from "@/lib/supabase/client";
import {progressSchema,resultQuery} from "@/features/live-quiz/reward-model";

const reply=(status:number,value:unknown={})=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
export async function POST(request:Request){
  const env=settings();
  if(!env)return reply(503);
  if(request.headers.get("origin")!==env.origin)return reply(403);
  if(!request.headers.get("content-type")?.startsWith("application/json")||
     Number(request.headers.get("content-length"))>512)return reply(400);
  const input=resultQuery.safeParse(await request.json().catch(()=>null));
  if(!input.success)return reply(400);
  try{
    const member=await session();
    if(!member)return reply(401);
    const {data,error}=await member.db.rpc("quiz_wardrobe",{payload:{
      issuer:env.issuer,op:"progress",...input.data,
    }}).abortSignal(AbortSignal.timeout(5500));
    // An older wardrobe RPC returns invalid for a progress request during rollout.
    if(!error&&data&&typeof data==="object"&&!Array.isArray(data)&&data.error==="invalid")
      return new Response(null,{status:204,headers:{"Cache-Control":"private, no-store"}});
    const result=progressSchema.safeParse(data);
    return !error&&result.success?reply(200,result.data):reply(503);
  }catch{return reply(503);}
}
