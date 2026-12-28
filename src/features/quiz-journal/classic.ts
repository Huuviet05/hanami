import "server-only";
import {requireAccount} from "@/features/account/session";
import {getQuizAttempt} from "../quiz/repository";
import type {Report,Entry} from "./model";
import {journal} from "./repository";

export async function readClassic(id:string):Promise<Report|null>{
  const user=await requireAccount();
  const {data}=await getQuizAttempt(user,id);
  if(!data?.finished||!data.result||!data.submitted_at)return null;
  const timing=await journal<{items:Record<string,{ms:number|null;mistake:string|null}>}>({op:"classic",id});
  if(!timing)return null;
  return {id,mode:data.mode,ended:data.submitted_at,title:null,items:data.items.map((q):Entry=>{
    const keys=q.option_order.length?q.option_order:Object.keys(q.choices);
    const lookup=(key?:string|null)=>key&&keys.includes(key)?[keys.indexOf(key)]:[];
    const time=timing.items[q.item_id];
    return {prompts:q.removed?[]:[q.prompt,...(q.prompt_ja&&!q.prompt.includes(q.prompt_ja)?[q.prompt_ja]:[])],
      options:q.removed?[]:keys.map(k=>q.choices[k]),direction:"ja",kind:"single",skill:q.skill,
      selected:lookup(q.selected_option_id),correct:lookup(q.correct_option_id),removed:q.removed,
      outcome:q.outcome??(q.selected_option_id?q.is_correct?"correct":"wrong":"blank"),
      explanation:q.explanation_vi??"",note:q.particle?.distractor_notes_vi[q.selected_option_id??""],
      mistake:q.withdrawn?null:time?.mistake,ms:time?.ms??null,hints:0};
  })};
}
