import { analyse, type Count, type Result } from "../coach/stats";
import { plan, type Overview, type Paper } from "../coach/plan";
import { estimate } from "../pace/estimate";
import { addDays, dateInZone } from "../planner/calendar";
import { sections, type Subject } from "../workbook/plan";
import { forecast, risks, type Mode } from "./timing";

export const target=70;
export const lookback=60;
const maxPapers=3;
const fraction=(row:Count)=>row.correct/row.total;
export type Level="incomplete"|"single"|"skills"|"time"|"verify"|"ready";

function skillSummary(subject:Subject,rows:Result[],data:Overview) {
  const groups=rows.filter(r=>r.subject===subject);
  const counts=groups.reduce((a,r)=>({
    correct:a.correct+r.correct,wrong:a.wrong+r.wrong,blank:a.blank+r.blank,total:a.total+r.total,
  }),{correct:0,wrong:0,blank:0,total:0});
  const answered=counts.total-counts.blank;
  const missed=groups.filter(g=>g.wrong>0 && g.total-g.blank>=5)
    .sort((a,b)=>b.wrong/(b.total-b.blank)-a.wrong/(a.total-a.blank) || b.misses-a.misses || b.wrong-a.wrong);
  const worst=missed[0];
  const limited=answered<5 || answered<counts.total*.8;
  const focus=worst && !limited?{kind:worst.kind,correct:worst.correct,answered:worst.total-worst.blank,
    source:worst.source,size:plan(data,worst.kind,worst.source)?.positions.length??0}:null;
  return {subject,...counts,answered,limited,below:fraction(counts)*100<target,focus};
}
export type Skill=ReturnType<typeof skillSummary>;

export function readiness(data:Overview,today:string,zone:string) {
  const earliest=addDays(today,1-lookback);
  const recent=(date:string)=>{
    const d=dateInZone(date,zone);
    return d>=earliest && d<=today;
  };
  const papers:Paper[]=[];
  // Retakes replace the same period. Selecting the best attempt would hide weaknesses.
  for(const p of [...data.papers].sort((a,b)=>Date.parse(b.ended)-Date.parse(a.ended))){
    if(!recent(p.ended) || papers.some(row=>row.period===p.period))continue;
    papers.push(p);
    if(papers.length===maxPapers)break;
  }
  if(!papers.length)return {status:data.papers.length?"stale":"empty"} as const;
  const {ranking,overall}=analyse(papers);
  const complete=papers.filter(p=>{
    const {ranking}=analyse([p]);
    return sections.every(s=>{
      const groups=ranking.filter(g=>g.subject===s);
      return groups.reduce((n,g)=>n+g.blank,0)*5<=groups.reduce((n,g)=>n+g.total,0);
    });
  }).length;
  const skills=sections.map(s=>skillSummary(s,ranking,data));
  const weakest=[...skills].filter(s=>!s.limited && (s.below||s.wrong))
    .sort((a,b)=>fraction(a)-fraction(b)||b.wrong-a.wrong)[0];
  const difficult=skills.filter(s=>s.below && !s.limited);
  const drillHistory=data.drills.filter(d=>d.status==="done" && d.ended_at && recent(d.ended_at));
  const speeds=estimate({...data,papers,drills:drillHistory});
  const expected=forecast(papers[0],speeds);
  const timing=risks(papers,expected);
  const pressure=timing.filter(t=>t.risk!=="within" && t.risk!=="unmeasured");
  const limited=complete<Math.min(papers.length,2) || skills.some(s=>s.limited);
  const level:Level=limited?"incomplete":papers.length===1?"single":difficult.length?"skills":
    pressure.length?"time":timing.some(t=>t.observed<2)?"verify":"ready";
  const errors={} as Record<Subject,number>;
  for(const s of skills)errors[s.subject]=s.limited?0:s.wrong/s.answered;
  const mode:Mode=pressure.some(t=>t.stage!==2)?0:1;
  const primary=weakest?.below ? weakest.subject :
    pressure[0]?.stage===2?"L":pressure[0]?.stage===0?"V":pressure[0]?.stage===1?
    (expected.G.seconds>expected.R.seconds?"G":"R"):weakest?.subject??"V";
  return {
    status:"report" as const, level, skills, overall, complete, primary, timing, expected, errors, mode,
    periods:papers.map(p=>({period:p.period,day:dateInZone(p.ended,zone),id:p.id})),
    timeWarning:pressure.length>0,
    pending:data.drills.some(d=>d.status==="open"),
  };
}

export type Assessment=ReturnType<typeof readiness>;
export type Report=Extract<Assessment,{status:"report"}>;
