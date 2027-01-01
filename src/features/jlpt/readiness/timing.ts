import type { Paper } from "../coach/plan";
import { layout } from "../coach/plan";
import { minutes, range } from "../exam/model";
import type { Speeds } from "../pace/estimate";
import { sections, type Subject } from "../workbook/plan";

export type Forecast = Record<Subject,{seconds:number;measured:number;questions:number}>;
export type Risk = "unmeasured"|"within"|"close"|"unfinished"|"over"|"missed";
export type Timing = {
  stage:number; limit:number; peak:number|null; observed:number;
  blankNearLimit:number; risk:Risk; projected:number|null; measured:number; questions:number;
};

export function forecast(paper:Paper,speeds:Speeds):Forecast {
  const rows=layout(paper.period);
  const result={} as Forecast;
  for(const subject of sections){
    const total={seconds:0,measured:0,questions:0};
    for(const row of rows.filter(r=>r.subject===subject)){
      const pace=speeds[row.kind];
      total.seconds+=row.length*pace.seconds;
      total.questions+=row.length;
      if(pace.source==="active")total.measured+=row.length;
    }
    result[subject]=total;
  }
  return result;
}

export function risks(papers:Paper[],expected:Forecast):Timing[] {
  return minutes.map((limitMinutes,stage)=>{
    const limit=limitMinutes*60;
    const skills=stage===0?[expected.V]:stage===1?[expected.G,expected.R]:[expected.L];
    const measured=skills.reduce((n,g)=>n+g.measured,0);
    const questions=skills.reduce((n,g)=>n+g.questions,0);
    // A few timed questions or a default pace cannot by themselves predict a shortage.
    const projected=stage!==2 && measured*2>=questions ? skills.reduce((n,g)=>n+g.seconds,0) : null;
    const observed:number[]=[];
    let blankNearLimit=0;
    for(const p of papers){
      const elapsed=p.elapsed[stage];
      if(!Number.isFinite(elapsed) || elapsed<=0 || elapsed>limit)continue;
      const [start,end]=range(p.period,stage);
      const states=p.states.slice(start,end);
      const blank=states.split("B").length-1;
      if(elapsed>=limit*.95)blankNearLimit+=blank;
      // Rapid partial submissions are not evidence of comfortably finishing.
      if(elapsed>=limit*.95 || (elapsed>=limit*.2 && blank<=states.length*.2))observed.push(elapsed);
    }
    const peak=observed.length?Math.max(...observed):null;
    let risk:Risk=peak===null?"unmeasured":"within";
    if(stage===2) {
      // Audio dictates the sequence. Using all the listening time is normal.
      if(blankNearLimit)risk="missed";
    } else if(blankNearLimit)risk="unfinished";
    else if(projected!==null && projected>limit)risk="over";
    else if(Math.max(peak??0,projected??0)>=limit*.95)risk="close";
    return {stage,limit,peak,observed:observed.length,blankNearLimit,risk,projected,measured,questions};
  });
}

export const reserves=[{v:1,gr:3},{v:2,gr:5},{v:3,gr:7}] as const;
export type Mode=0|1|2;
export function allocation(expected:Forecast,errors:Record<Subject,number>,mode:Mode) {
  const {v,gr}=reserves[mode];
  const working=minutes[1]-gr;
  const grammar=expected.G.seconds*(1+errors.G*.25);
  const reading=expected.R.seconds*(1+errors.R*.25);
  // Protect reading time even if the learner has spent too long on grammar.
  const g=Math.max(18,Math.min(32,Math.round(working*grammar/(grammar+reading))));
  return {vocabulary:minutes[0]-v,vReview:v,grammar:g,reading:working-g,grReview:gr,
    switchAt:minutes[1]-g,listening:minutes[2]};
}
