import "server-only";
import {session} from "@/features/account/session";
import {settings} from "@/lib/supabase/client";
import type {Json} from "@/lib/supabase/database";
import type {Entry,Report} from "./model";

export async function journal<T>(input:Record<string,unknown>){
  const user=await session(),env=settings();
  if(!user||!env)return null;
  const {data,error}=await user.db.rpc("quiz_journal",{payload:{...input,issuer:env.issuer} as Json})
    .abortSignal(AbortSignal.timeout(9000));
  if(error||!data||typeof data!=="object"||Array.isArray(data)||"error" in data)return null;
  return data as T;
}
export const readRun=(id:string)=>journal<Report>({op:"read",id});
export function record(input:{id:string;source:string;title:string;turn:number;total:number;item:Entry}){
  return journal<{ok:true}>({op:"answer",...input});
}
