"use server";
import { revalidatePath } from "next/cache";
import { attempt, errors, mutation, questionView } from "./model";
import { validChoice } from "./choices";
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
  const result=attempt.safeParse(input);
  if (!result.success) return {error:errors.invalid};
  const {id,draft,index,revision,choice}=result.data;
  const doc=await readQuiz(id,draft);
  if (!doc || doc.revision!==revision) return {error:errors.changed};
  const q=doc.body.questions[index], next=doc.body.questions[index+1];
  if (!q || (choice!==-1 && !validChoice(q,choice))) return {error:errors.invalid};
  return {correct:q.correct, right:q.correct===choice, explanation:q.explanation,
    next:next ? questionView(next) : null};
}
