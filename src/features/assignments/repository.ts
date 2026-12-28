import "server-only";
import {client,settings,serverDb} from "@/lib/supabase/client";
import type {Json} from "@/lib/supabase/database";
import {problems,type Failure,type Item} from "./model";

export async function store<T extends object>(payload:Record<string,Json>):Promise<T|Failure>{
  const config=settings();
  if(!config)return {error:"unavailable"};
  const db=(await serverDb())??client(config);
  const {data,error}=await db.rpc("quiz_assignment",{payload:{...payload,issuer:config.issuer}})
    .abortSignal(AbortSignal.timeout(8500));
  if(error||!data||typeof data!=="object"||Array.isArray(data))return {error:"unavailable"};
  if("error" in data)return {error:typeof data.error==="string" && Object.hasOwn(problems,data.error)
    ? data.error as keyof typeof problems : "unavailable"};
  return data as unknown as T;
}
export const listAssignments=()=>store<{items:Item[]}>({op:"list"});
