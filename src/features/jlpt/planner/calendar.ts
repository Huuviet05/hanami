import type { Session } from "../session/cache";
import { estimate, spent, type Speeds } from "../pace/estimate";
import { analyse } from "../coach/stats";
import { plan, type Kind, type Overview } from "../coach/plan";

export type Preferences = {target:string;weekdays:number[];minutes:number;skip:boolean};
export type CalendarState = {
  goal:Preferences|null; today:string; zone:string; budget:number; revision:number; learned:string[];
};
export type Lesson = {lesson_id:string; title:string; active?:string|null; completed:boolean};
export type PlannerData = {state:CalendarState; lessons:Lesson[]; overview:Overview};
export type Topic = {kind:Kind;source:string;correct:number;total:number;size:number;period:Session};
export type Slot = {
  date:string;review:boolean;lesson?:Lesson;topics:Topic[];
  lessonSeconds:number;usedSeconds:number;freeSeconds:number;
};

const dayMs = 86400000;
export function addDays(day:string,n:number) {
  return new Date(Date.parse(day)+dayMs*n).toISOString().slice(0,10);
}
export function distance(start:string,end:string) {
  return Math.round((Date.parse(end)-Date.parse(start))/dayMs);
}
export const weekday=(day:string)=>new Date(day).getUTCDay() || 7;
export function dateInZone(timestamp:string,zone:string) {
  return new Intl.DateTimeFormat("sv-SE",{timeZone:zone}).format(new Date(timestamp));
}

// Match the plan's local calendar, even at midnight and across DST boundaries.
export function dailyEvidence({state:{today,zone},overview}:PlannerData) {
  const first=addDays(today,-13);
  const date=new Intl.DateTimeFormat("sv-SE",{timeZone:zone});
  const local=(stamp:string)=>date.format(new Date(stamp));
  const papers=overview.papers.filter(p=>{const d=local(p.ended);return d>=first && d<=today;});
  const totals=new Map<Kind,{correct:number;total:number}>();
  for(const g of analyse(papers).ranking) {
    totals.set(g.kind,{correct:g.correct,total:g.correct+g.wrong});
  }
  const completed=[];
  for(const d of overview.drills) {
    if(d.status!=="done" || !d.ended_at || d.score===null) continue;
    const day=local(d.ended_at);
    if(day<first || day>today) continue;
    if(day===today) completed.push(d);
    const counts=totals.get(d.kind) ?? {correct:0,total:0};
    counts.correct+=d.score;
    counts.total+=d.positions.length;
    totals.set(d.kind,counts);
  }
  const topics:Topic[]=[];
  const {ranking}=analyse(overview.papers);
  for(const g of ranking) {
    const counts=totals.get(g.kind);
    if(!counts || counts.total<5) continue;
    const batch=plan(overview,g.kind,g.source);
    if(batch) topics.push({kind:g.kind,source:g.source,...counts,size:batch.positions.length,period:batch.period});
  }
  topics.sort((a,b)=>a.correct/a.total-b.correct/b.total || b.total-a.total);
  return {topics,completed,speeds:estimate(overview),pending:overview.drills.find(d=>d.status==="open"),
    sufficient:[...totals.values()].some(row=>row.total>=5)};
}

// Shorten individual-question drills, but never break a passage into fragments.
// A smaller limit on a full batch keeps the same source selected by the server.
function fit(t:Topic,seconds:number,speeds:Speeds):Topic | undefined {
  const n=Math.min(t.size,Math.floor(seconds/speeds[t.kind].seconds));
  if(n<1 || (n<t.size && ["G3","R2","R3","R4"].includes(t.kind)))return;
  return {...t,size:n};
}

export function schedule(data:PlannerData,prefs:Preferences,evidence=dailyEvidence(data),preferred?:Kind) {
  const {state:{today,learned},lessons}=data;
  const days=distance(today,prefs.target);
  const remaining=lessons.filter(l=>!l.completed).sort((a,b)=>Number(!!b.active)-Number(!!a.active));
  const slots:Slot[]=[];
  const weeks=new Map<string,Slot[]>();
  if(days>0 && days<=730) for(let i=0;i<days;i++) {
    const date=addDays(today,i);
    if(!prefs.weekdays.includes(weekday(date)) || (!i && prefs.skip)) continue;
    const slot:Slot={date,review:false,topics:[],lessonSeconds:0,usedSeconds:0,freeSeconds:0};
    const week=addDays(date,1-weekday(date));
    const group=weeks.get(week) ?? [];
    group.push(slot);weeks.set(week,group);slots.push(slot);
  }
  const already=lessons.find(l=>l.completed && learned.includes(l.lesson_id));
  if(already && slots[0]?.date===today) slots[0].lesson=already;
  // Never displace an unfinished lesson to reserve an optional weekly review.
  let spare=slots.length-remaining.length-Number(!!slots[0]?.lesson);
  for(const week of weeks.values()){
    const last=week.at(-1)!;
    if(spare>0 && !last.lesson && (week.length>1 || !remaining.length)) {last.review=true;spare--;}
  }
  let allocated=0, turn=0;
  const {topics,completed,pending,speeds}=evidence;
  const choices:Topic[]=[];
  const budget=prefs.minutes*60;
  for(const slot of slots) {
    if(!slot.review && !slot.lesson && allocated<remaining.length) slot.lesson=remaining[allocated++];
    if(!slot.lesson) slot.review=true;
    const current=slot.date===today;
    const used=new Set<Kind>(current?completed.map(d=>d.kind):[]);
    // A lesson is a study block, not a measured quiz. Reserve up to ten minutes.
    slot.lessonSeconds=slot.lesson?Math.min(600,Math.floor(budget*.6)):0;
    if(current){
      slot.usedSeconds=completed.reduce((n,d)=>n+spent(d,data.overview,speeds),0);
      if(pending)slot.usedSeconds+=pending.positions.length*speeds[pending.kind].seconds;
    }
    slot.freeSeconds=Math.max(0,budget-slot.lessonSeconds-slot.usedSeconds);
    if(current && pending)continue;
    const order=[...topics.slice(turn),...topics.slice(0,turn)].filter(t=>!used.has(t.kind));
    if(current){
      for(const topic of order) {
        const candidate=fit(topic,slot.freeSeconds,speeds);
        if(candidate)choices.push(candidate);
      }
      const index=order.findIndex(t=>t.kind===preferred);
      if(index>0)order.unshift(...order.splice(index,1));
    }
    for(const topic of order){
      const candidate=fit(topic,slot.freeSeconds,speeds);
      if(!candidate)continue;
      slot.topics.push(candidate);
      slot.freeSeconds-=candidate.size*speeds[candidate.kind].seconds;
    }
    // Rotate forecast topics. Today's order is always recomputed from current evidence.
    if(topics.length)turn=(turn+slot.topics.length)%topics.length;
  }
  return {slots,days,remaining:remaining.length,missing:remaining.length-allocated,choices};
}
