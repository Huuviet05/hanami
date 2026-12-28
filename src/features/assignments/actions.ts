"use server";
import {cookies} from "next/headers";
import {createHmac,randomBytes} from "node:crypto";
import {z} from "zod";
import {session} from "@/features/account/session";
import {settings,cookieOptions} from "@/lib/supabase/client";
import type {Json} from "@/lib/supabase/database";
import {makeCards} from "../live-quiz/cards";
import {creation,request,type Failure,type Response} from "./model";
import {advance,project,type Assignment} from "./game";
import {store} from "./repository";

export async function assign(input:unknown):Promise<{id:string}|Failure>{
  const parsed=creation.safeParse(input);
  if(!parsed.success)return {error:"invalid"};
  const user=await session(), config=settings();
  if(!user || !config)return {error:"signin"};
  const quiz=await makeCards(parsed.data,user.id,config.secret);
  if(!quiz)return {error:"invalid"};
  const saved=await store<Assignment>({op:"create",hours:parsed.data.hours,quiz:quiz as unknown as Json});
  return "error" in saved?saved:{id:saved.id};
}

export async function participate(id:string,input:unknown):Promise<Response>{
  const parsed=request.safeParse(input);
  if(!z.uuid().safeParse(id).success || !parsed.success)return {error:"invalid"};
  const config=settings();
  if(!config)return {error:"unavailable"};
  const user=await session(), jar=await cookies();
  const cmd=parsed.data;
  let guest=jar.get("hanami-assignment")?.value;
  if(!user && cmd.op==="join"){
    if(!guest || !/^[a-f0-9]{64}$/.test(guest))guest=randomBytes(32).toString("hex");
    jar.set("hanami-assignment",guest,cookieOptions(config,30*86400));
  }
  const key=createHmac("sha256",config.secret)
    .update("assignment:"+id+":"+(user?"member:"+user.id:"guest:"+guest)).digest("hex");
  for(let tryNo=0;tryNo<8;tryNo++){
    const before=await store<Assignment>({op:cmd.op==="close"?"close":"read",id});
    if("error" in before)return before;
    if(cmd.op==="close")return {view:project(before,key)};
    const action=advance(before,key,cmd);
    if(action==="read")return {view:project(before,key)};
    if(action!=="write")return action;
    const updated=await store<Assignment>({op:"write",id,revision:before.revision,players:before.players as unknown as Json});
    if("error" in updated){
      if(updated.error==="conflict"){
        await new Promise(r=>setTimeout(r,20+Math.random()*120));
        continue;
      }
      return updated;
    }
    return {view:project(updated,key)};
  }
  return {error:"conflict"};
}
