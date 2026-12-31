import { shape } from "../exam/edition";
import type { Item } from "../exam/model";
import { sessions, type Session } from "../session/cache";
import type { Edition } from "../session/errata";
import { sections, type Subject } from "../workbook/plan";

export const names = {
  V1:"読み方", V2:"漢字表記", V3:"文脈規定", V4:"言い換え類義", V5:"用法",
  G1:"文法形式の判断", G2:"文の組み立て", G3:"文章の文法",
  R1:"内容理解(短文)", R2:"内容理解(中文)", R3:"内容理解(長文)", R4:"情報検索",
  L1:"課題理解", L2:"ポイント理解", L3:"概要理解", L4:"発話表現", L5:"即時応答",
} as const;
export type Kind = keyof typeof names;
export const isKind = (v: unknown):v is Kind => typeof v === "string" && Object.hasOwn(names,v);
export type Paper = {
  id:string; period:Session; edition:Edition; ended:string; elapsed:number[]; states:string;
};
export type Receipt = {
  id:string; source_id:string; kind:Kind; period:Session; positions:number[]; status:"open"|"done"|"discarded";
  score:number|null; created_at:string; ended_at:string|null;
};
export type Drill = Receipt & { edition:Edition; revision:number; marks:number[]; key?:number[] };
export type Overview = { activity?:Record<string,number[]>; papers:Paper[]; excluded:Session[]; drills:Receipt[] };
export type PracticePage = { drill:Drill; items:Item[] };

// Structural metadata only. A private-pack test checks all 33 editions.
export function layout(period:Session) {
  const {V,G,L} = shape(period);
  const lengths = {V:[V-27,6,11,5,5],G:[13,5,G-18],R:[4,6,4,2],L:[6,6,3,4,L-19]};
  let offset = 0;
  return sections.flatMap(subject => lengths[subject].map((length,i) => {
    const kind = (subject + (i+1)) as Kind;
    const start = offset;
    offset += length;
    return {kind,subject,start,length};
  }));
}

// Both sides of repeated prompts, including the affected reading block, are
// ineligible for transfer practice. Exclude the disputed 07/2023 grammar key.
const excluded: Partial<Record<Session,string[]>> = {
  "2010-07":["V8"],"2012-07":["G1"],"2012-12":["R8","R9","R10"],
  "2013-07":["V13"],"2013-12":["V1","G13"],"2014-07":["V11"],"2017-07":["V13"],
  "2021-07":["V6","G3","V13"],"2021-12":["V6","V12","G12","R8","R9","R10"],
  "2023-07":["G22"],"2023-12":["V11"],
};
export function sectionStart(period:Session, subject:Subject) {
  const {V,G,R} = shape(period);
  return {V:0,G:V,R:V+G,L:V+G+R}[subject];
}

export function blocks(period:Session, kind:Kind) {
  const {start,length,subject} = layout(period).find(group=>group.kind===kind)!;
  const first = sectionStart(period,subject);
  const width = kind==="G3" || kind==="R3" || kind==="R4" ? length : kind==="R2" ? 3 : 1;
  return Array.from({length:length/width},(_,i) => Array.from({length:width},(_,j)=>start+i*width+j))
    .filter(block => !block.some(ix => excluded[period]?.includes(subject+(ix-first+1))));
}

export function plan(data:Overview, kind:Kind, sourceId?:string, limit=5) {
  if(!Number.isInteger(limit)||limit<1||limit>5)return null;
  const source = sourceId ? data.papers.find(p=>p.id===sourceId) : data.papers[0];
  if (!source) return null;
  const taken = new Set([...data.excluded, ...data.papers.map(p=>p.period)]);
  const used = new Set(data.drills.flatMap(d=>d.positions.map(ix=>d.period+"/"+ix)));
  const candidates = sessions.filter(p=>!taken.has(p)).sort().reverse();
  let best: {period:Session;positions:number[];kind:Kind;source_id:string}|null = null;
  for (const period of candidates) {
    const positions:number[] = [];
    for (const block of blocks(period,kind)) {
      if (positions.length+block.length<=5 && !block.some(ix=>used.has(period+"/"+ix)))
        positions.push(...block);
    }
    if (positions.length>(best?.positions.length ?? 0)) best = {period,positions,kind,source_id:source.id};
    if (positions.length===5) break;
  }
  if(!best || best.positions.length<=limit)return best;
  if(["G3","R2","R3","R4"].includes(kind)) return null;
  return {...best,positions:best.positions.slice(0,limit)};
}
