import "server-only";
import { randomBytes } from "node:crypto";
import { readQuiz } from "../quiz-studio/repository";
import { publicUnit } from "../deck-quiz/repository";
import { question } from "../deck-quiz/engine";
import type { Card } from "./report";

export async function makeCards(cmd:{source:string;count:number},key:string,secret:string) {
  const unit = publicUnit(cmd.source);
  let cards: Card[];
  let title: string;
  if (unit) {
    if (unit.source.choices < cmd.count) return null;
    const config = { ...cmd, kind:"single", direction:"ja", guided:false } as const;
    const nonce = randomBytes(16).toString("hex");
    cards = Array.from({length:cmd.count},(_,index) => {
      const q = question({ owner:key, secret },{ config,nonce,index },unit.pool);
      return {question:q.item,correct:q.correct[0],reading:q.readings[0]};
    });
    title = unit.source.group+" · "+unit.source.name;
  } else {
    const [scope,id] = cmd.source.split(":");
    const doc = await readQuiz(id,scope==="draft");
    if (!doc || (scope==="draft" && !doc.mine) || cmd.count>doc.body.questions.length)
      return null;
    title = doc.body.title;
    cards = doc.body.questions.slice(0,cmd.count).map(q=>({question:{prompts:[q.prompt],options:q.options,...(q.kind?{kind:q.kind}:{})},
      correct:q.correct,reading:"",explanation:q.explanation}));
  }
  return {title,cards};
}
