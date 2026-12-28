import { includesOption, type Format } from "../quiz-studio/choices";
import type { Question } from "../deck-quiz/model";

export type Team = 1 | 2;
export type Card = { question: Question & Format; correct: number; reading: string; explanation?: string };
export type Mark = { choice: number; elapsed: number; activeMs?:number; bonus: number };
export type Result = {
  id: string; name: string; status: "in"|"waiting"|"out"; right: number; points: number;
  team?: Team; marks?: (Mark|null)[];
};
export type RecordGame = { title: string; cards: Card[]; players: Result[]; teams?: boolean; seconds:number; bonus:boolean };
export type Report = ReturnType<typeof report>;
export function teamScores(players: Pick<Result,"team"|"points"|"right">[]) {
  return ([1,2] as const).map(team => {
    const members = players.filter(p=>p.team===team);
    const total = members.reduce((n,p)=>n+p.points,0);
    const size = members.length;
    return { team, size, total, average: size ? total / size : 0,
      right:members.reduce((n,p)=>n+p.right,0) };
  }).sort((a,b)=>b.average-a.average);
}

type FinalScore=Pick<Result,"team"|"points"|"right"|"id"> & {rank:number};
export function podiumOutcome(players:FinalScore[],me:string,teams=false){
  const leaders=players.filter(p=>p.rank===1&&p.points>0);
  const player=players.find(p=>p.id===me);
  if(!player||!leaders.length)return "complete";
  if(teams){
    const [first,second]=teamScores(players);
    if(!first.size||!second.size)return "complete";
    if(first.total*second.size===second.total*first.size)return "team-tie";
    return first.team===player.team?"team-win":first.team===1?"sakura":"fuji";
  }
  if(player.rank!==1)return "complete";
  return leaders.length===1?"win":"tie";
}

function mean(values: number[]) {
  return values.length ? Math.round(values.reduce((a,b)=>a+b,0)/values.length) : null;
}
// Project only data allowed for this viewer. Missing answers count toward completion and accuracy,
// but never become zero-second responses.
export function report(game:RecordGame, viewer?:string) {
  const players = game.players.filter(p=>p.status==="in");
  const details = players.filter(p=>viewer===undefined || p.id===viewer).map(p=>{
    const marks = game.cards.map((_,i)=>p.marks?.[i] ?? null);
    const submitted = marks.filter((m):m is Mark=>m!==null);
    return { id:p.id, name:p.name, team:p.team, right:p.right, points:p.points,
      bonus:p.points-100*p.right, answered:submitted.length, marks,
      average:mean(submitted.map(m=>m.elapsed)),active:mean(submitted.flatMap(m=>m.activeMs??[])) };
  });
  const items = game.cards.map((card,i)=>{
    const answers = players.flatMap(p=>p.marks?.[i] ?? []);
    const distribution = card.question.options.map((_,j)=>answers.filter(a=>includesOption(card.question,a.choice,j)).length);
    return { ...card, distribution, right:answers.filter(a=>a.choice===card.correct).length,
      skipped:players.length-answers.length, average:mean(answers.map(m=>m.elapsed)),active:mean(answers.flatMap(m=>m.activeMs??[])) };
  });
  return { title:game.title, size:players.length, items, details, teams:game.teams ? teamScores(players) : [],
    right:players.reduce((n,p)=>n+p.right,0), answered:items.reduce((n,q)=>n+players.length-q.skipped,0) };
}
