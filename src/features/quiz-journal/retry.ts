"use server";
import {z} from "zod";
import {grade} from "../deck-quiz/engine";
import {record,readRun} from "./repository";
import {windows,canRetry,duration,type Entry} from "./model";
import {visible} from "./visible";
const schema=z.strictObject({id:z.uuid(),run:z.uuid(),includeBlank:z.boolean(),turn:z.int().nonnegative(),
  selected:z.array(z.int().min(-1).max(3)).max(4),spans:windows});
export async function checkRetry(input:unknown){
  const now=Date.now();
  const parsed=schema.safeParse(input);
  if(!parsed.success)return null;
  const {id,run,turn,selected,includeBlank,spans}=parsed.data;
  const report=await readRun(id);
  const source=report?.items.filter(q=>canRetry(q,includeBlank));
  const q=source?.[turn];
  if(!source||!q||selected.some(i=>i>=q.options.length))return null;
  const review=grade(q.kind==="boolean"?"single":q.kind,selected,q.correct,0,[]);
  if(!review)return null;
  const item:Entry={...q,hints:0,selected,outcome:review.right?"correct":review.blank?"blank":"wrong",ms:duration(spans,now)};
  if(!await record({source:"retry:"+id+":"+includeBlank,id:run,title:report?.title??"Quiz",
    turn,total:source.length,item}))return null;
  return {item,next:source[turn+1]?visible(source[turn+1]):null};
}
