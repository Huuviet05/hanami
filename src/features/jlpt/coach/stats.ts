import { layout, plan, type Overview, type Paper, type Kind } from "./plan";
import type { Subject } from "../workbook/plan";

export type Count = { correct:number; wrong:number; blank:number; total:number };
export type Result = Count & { kind:Kind; subject:Subject; misses:number; periods:number; source:string };

function count(states:string):Count {
  const wrong = states.split("W").length-1, blank = states.split("B").length-1;
  return {total:states.length,correct:states.length-wrong-blank,wrong,blank};
}
export const accuracy = (g:Count) => Math.round(100*g.correct/g.total);
export const errorRate = (g:Count) => g.wrong/Math.max(1,g.total-g.blank);

function groups(paper:Paper) {
  const fields = layout(paper.period);
  if (fields.reduce((n,f)=>n+f.length,0)!==paper.states.length || /[^WCB]/.test(paper.states))
    throw Error("Invalid N3 result");
  return fields.map(({kind,subject,start,length}) => ({
    kind,subject,...count(paper.states.slice(start,start+length)),
  }));
}

// RPC returns the newest paper first. Retakes stay visible in the chart but
// only the latest score per period contributes to the skill profile.
export function analyse(papers:Paper[], filter:Subject | "" = "") {
  const seen = new Set<string>();
  const byKind = new Map<Kind,Result>();
  const trend = papers.map(paper => {
    const included = !seen.has(paper.period);
    seen.add(paper.period);
    const total = count("");
    for (const group of groups(paper)) {
      if (filter && group.subject!==filter) continue;
      const row = byKind.get(group.kind) ?? {
        ...count(""),kind:group.kind,subject:group.subject,source:paper.id,misses:0,periods:0,
      };
      for (const key of ["correct","wrong","blank","total"] as const) {
        total[key] += group[key];
        if (included) row[key] += group[key];
      }
      if (included) {
        if (group.wrong>0) {
          if (!row.misses) row.source=paper.id;
          row.misses++;
        }
        row.periods++;
        byKind.set(row.kind,row);
      }
    }
    return {paper,...total,percent:accuracy(total),included};
  });
  const ranking = [...byKind.values()].sort((a,b)=>b.misses-a.misses ||
    errorRate(b)-errorRate(a) || b.wrong-a.wrong || b.blank-a.blank);
  const overall = count("");
  for (const row of ranking) for (const key of ["correct","wrong","blank","total"] as const) overall[key]+=row[key];
  return {ranking,trend,periods:seen.size,overall};
}

// Only automatic suggestions can fall through. A learner's explicit choice wins.
export function recommend(data:Overview, ranking:Result[], choice?:Kind) {
  return ranking.find(r=>r.kind===choice)
    ?? ranking.find(r=>plan(data,r.kind,r.source))
    ?? ranking[0];
}
