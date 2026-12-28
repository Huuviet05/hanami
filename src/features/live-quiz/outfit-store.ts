import "server-only";
import {z} from "zod";
import type {session} from "@/features/account/session";
import {settings} from "@/lib/supabase/client";
import {progressSchema} from "./reward-model";
import {variants} from "./outfit";

type Member=NonNullable<Awaited<ReturnType<typeof session>>>;
export const preference=z.strictObject({avatar:z.int().min(0).max(variants-1),revision:z.int().min(0).max(2147483647)});
const response=preference.extend({conflict:z.boolean(),progress:progressSchema.optional()});

export async function accountOutfit(member:Member,save?:z.infer<typeof preference>){
  const env=settings();
  if(!env)return null;
  try{
    const {data,error}=await member.db.rpc("quiz_wardrobe",{payload:{
      issuer:env.issuer,...(save?{op:"save",...save}:{op:"read"}),
    }}).abortSignal(AbortSignal.timeout(5500));
    if(error)return null;
    return response.safeParse(data).data??null;
  }catch{return null;}
}
