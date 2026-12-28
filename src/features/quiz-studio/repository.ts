import "server-only";
import { client, settings, serverDb } from "@/lib/supabase/client";
import type { Json } from "@/lib/supabase/database";
import type { RecordGame } from "../live-quiz/report";
import { errors, quiz, resource, type Catalog, type Document, type Past } from "./model";

type Failure = {error:keyof typeof errors};
export async function studio<T extends object>(payload:Record<string,Json>):Promise<T|Failure> {
  const env=settings();
  if (!env) return {error:"unavailable"};
  const db=(await serverDb()) ?? client(env);
  const {data,error}=await db.rpc("quiz_studio",{payload:{...payload,issuer:env.issuer}})
    .abortSignal(AbortSignal.timeout(9000));
  if(error || !data || typeof data!=="object" || Array.isArray(data)) return {error:"unavailable"};
  if("error" in data) return {error:typeof data.error==="string" && Object.hasOwn(errors,data.error)
    ? data.error as keyof typeof errors : "unavailable"};
  return data as unknown as T;
}
export async function catalog() {
  return studio<Catalog>({action:"catalog"});
}
export async function readQuiz(id:string,draft:boolean) {
  if (!resource.safeParse({id,draft}).success) return null;
  const result=await studio<Document>({action:draft?"edit":"published",id});
  if ("error" in result || !quiz.safeParse(result.body).success) return null;
  return result;
}
export async function historyList() {
  return studio<{reports:Past[]}>({action:"reports"});
}
export async function historyItem(id:string) {
  if (!resource.safeParse({id,draft:false}).success) return null;
  const result=await studio<{snapshot:RecordGame;ended:string}>({action:"report",id});
  return "error" in result ? null : result;
}
