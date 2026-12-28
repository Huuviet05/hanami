"use server";
import { revalidatePath } from "next/cache";
import { attempt, errors, mutation, questionView } from "./model";
import {z} from "zod";
import {session} from "@/features/account/session";
import {record} from "../quiz-journal/repository";
import {duration,journalError,windows,type Entry} from "../quiz-journal/model";
import { includesOption,validChoice } from "./choices";
import { readQuiz, studio } from "./repository";

export async function saveQuiz(input:unknown) {
  const result=mutation.safeParse(input);
  if (!result.success) return {error:errors.invalid};
  const saved=await studio<{id:string}>(result.data);
  if ("error" in saved) return {error:errors[saved.error]};
  revalidatePath("/quiz","layout");
  return {id:saved.id};
}

export async function checkQuestion(input:unknown) {
  const result=attempt.extend({run:z.uuid(),spans:windows,member:z.boolean()}).safeParse(input);
  if (!result.success) return {error:errors.invalid};
  const {id,draft,index,revision,choice}=result.data;
  const now=Date.now();
  const user=await session();
  if(result.data.member&&!user)return {error:errors.denied};
  const doc=await readQuiz(id,draft);
  if (!doc || doc.revision!==revision) return {error:errors.changed};
  const q=doc.body.questions[index], next=doc.body.questions[index+1];
  if (!q || (choice!==-1 && !validChoice(q,choice))) return {error:errors.invalid};
  const indices=(value:number)=>q.options.flatMap((_,i)=>includesOption(q,value,i)?[i]:[]);
  const row:Entry={prompts:[q.prompt],options:q.options,kind:q.kind??"single",direction:"ja",
    correct:indices(q.correct),selected:indices(choice),outcome:choice<0?"blank":choice===q.correct?"correct":"wrong",
    ms:duration(result.data.spans,now),explanation:q.explanation,hints:0};
  if(user&&result.data.member){
    const stored=await record({id:result.data.run,source:["studio",id,revision,draft].join(":"),
      title:doc.body.title,total:doc.body.questions.length,turn:index,item:row});
    if(!stored)return {error:journalError};
  }
  return {row,correct:q.correct, right:q.correct===choice, explanation:q.explanation,
    next:next ? questionView(next) : null};
}
