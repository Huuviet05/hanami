import {matchesQuiz} from "../quiz-studio/discovery";
import {difficult} from "./insights";
import type {Report} from "./report";

export const pageSize=20;
type Filters={hard:boolean;missed:boolean;query:string};

export function reportRows(data:Report,player:Report["details"][number],{hard,missed,query}:Filters) {
  const ordered=hard?difficult(data):data.items.map((item,index)=>({item,index}));
  const find=query.normalize("NFKC").trim();
  return ordered.filter(({item,index})=>{
    if(missed&&player.marks[index]?.choice===item.correct)return false;
    if(!find)return true;
    if(/^#?\d+$/.test(find))return index+1===Number(find.replace("#",""));
    return matchesQuiz(item.question.prompts.join(" "),find);
  });
}
