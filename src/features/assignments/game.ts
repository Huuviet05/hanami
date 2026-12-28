import {randomUUID} from "node:crypto";
import {validChoice} from "../quiz-studio/choices";
import {report, type Card, type Mark, type Result} from "../live-quiz/report";
import type { View, Request, Failure } from "./model";

type Seat = Result & {key:string; opened:number; marks:Mark[]};
export type Assignment = {
  id:string; revision:string; host:boolean; now:number; end:number;
  quiz:{title:string;cards:Card[]};players:Seat[];
};

// Compare the submitted turn against this learner only, even after a concurrent update.
export function advance(room:Assignment,key:string,cmd:Request):"read"|"write"|Failure {
  if(cmd.op==="close") return {error:"denied"};
  if(cmd.op==="read" || room.now>=room.end) return "read";
  if(room.host) return {error:"denied"};
  const me=room.players.find(p=>p.key===key);
  if(cmd.op==="join") {
    if(me) return "read";
    if(room.players.length>=30) return {error:"full"};
    if(room.players.some(p=>p.name.normalize("NFKC").toLowerCase()===cmd.name.normalize("NFKC").toLowerCase()))
      return {error:"duplicate"};
    room.players.push({key,id:randomUUID(),name:cmd.name,status:"in",opened:room.now,marks:[],points:0,right:0});
    return "write";
  }
  if(!me) return {error:"denied"};
  if(cmd.turn!==me.marks.length) return "read";
  const card=room.quiz.cards[cmd.turn];
  if(!card || !validChoice(card.question,cmd.choice)) return {error:"invalid"};
  me.marks.push({choice:cmd.choice,elapsed:Math.max(0,room.now-me.opened),bonus:0});
  me.opened=room.now;
  if(cmd.choice===card.correct){me.right++;me.points+=100;}
  return "write";
}

export function project(room:Assignment,key:string):View {
  const {host,now,end,quiz,players}=room;
  const closed=now>=end;
  const me=players.find(p=>p.key===key);
  const view:View={host,title:quiz.title,now,end,count:quiz.cards.length,closed};
  if(host) view.members=players.map(p=>({name:p.name,count:p.marks.length}));
  if(me && !host) {
    view.turn=me.marks.length;
    if(!closed) view.question=quiz.cards[view.turn]?.question;
  }
  if(closed && players.length && (host||me)) {
    view.report=report({...quiz,players,seconds:0,bonus:false},host?undefined:me!.id);
  }
  return view;
}
