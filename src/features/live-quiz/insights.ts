import {includesOption} from "../quiz-studio/choices";
import type {Report} from "./report";
export const pct=(part:number,total:number)=>total?Math.round(part*100/total)+"%":"—";
export const letter=(i:number)=>String.fromCharCode(65+i);
export const difficult=(data:Report)=>data.items.map((item,index)=>({item,index}))
  .sort((a,b)=>a.item.right-b.item.right||b.item.skipped-a.item.skipped||a.index-b.index);
export const answerLetters=(card:Report["items"][number],choice?:number)=>
  card.question.options.flatMap((_,i)=>includesOption(card.question,choice,i)?[letter(i)]:[]).join(", ");
export function missedBy(data:Report,id:string){
  const player=data.details.find(p=>p.id===id);
  return player?data.items.filter((item,i)=>player.marks[i]?.choice!==item.correct):[];
}
