import {z} from "zod";
import {windows} from "@/features/quiz-journal/model";
import {journal} from "@/features/quiz-journal/repository";
export const dynamic="force-dynamic";
export function GET(){
  return Response.json({now:Date.now()},{headers:{"Cache-Control":"no-store"}});
}
const input=z.strictObject({id:z.uuid(),itemId:z.uuid(),spans:windows});
export async function POST(request:Request){
  if(request.headers.get("content-type")!=="application/json"||request.headers.get("sec-fetch-site")==="cross-site")
    return new Response(null,{status:403});
  const body=input.safeParse(await request.json().catch(()=>null));
  if(!body.success)return new Response(null,{status:400});
  const result=await journal({op:"focus",...body.data});
  return new Response(null,{status:result?204:403});
}
