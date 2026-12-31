import type { Session } from "../session/cache";
import { analyse } from "../coach/stats";
import { plan, type Kind, type Overview } from "../coach/plan";

export type Preferences = {target:string;weekdays:number[];minutes:number;skip:boolean};
export type CalendarState = {
  goal:Preferences|null; today:string; zone:string; budget:number; revision:number; learned:string[];
};
export type Lesson = {lesson_id:string; title:string; active?:string|null; completed:boolean};
export type PlannerData = {state:CalendarState; lessons:Lesson[]; overview:Overview};
export type Topic = {kind:Kind;source:string;correct:number;total:number;size:number;period:Session};
export type Slot = {date:string;review:boolean;lesson?:Lesson;topics:Topic[];quota:number};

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
  return {topics,completed,pending:overview.drills.find(d=>d.status==="open"),
    sufficient:[...totals.values()].some(row=>row.total>=5)};
}

export function schedule(data:PlannerData,prefs:Preferences,evidence=dailyEvidence(data)) {
  const {state:{today,learned},lessons}=data;
  const days=distance(today,prefs.target);
  const remaining=lessons.filter(l=>!l.completed).sort((a,b)=>Number(!!b.active)-Number(!!a.active));
  const slots:Slot[]=[];
  const weeks=new Map<string,Slot[]>();
  if(days>0 && days<=730) for(let i=0;i<days;i++) {
    const date=addDays(today,i);
    if(!prefs.weekdays.includes(weekday(date)) || (!i && prefs.skip)) continue;
    const slot:Slot={date,review:false,topics:[],quota:prefs.minutes>=30?2:1};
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
  const {topics,completed,pending}=evidence;
  for(const slot of slots) {
    if(!slot.review && !slot.lesson && allocated<remaining.length) slot.lesson=remaining[allocated++];
    if(!slot.lesson) slot.review=true;
    const current=slot.date===today;
    const done=current?completed.length:0;
    const open=current && pending?1:0;
    const used=new Set<Kind>(current?completed.map(d=>d.kind):[]);
    if(pending && current) used.add(pending.kind);
    const n=slot.quota-done-open;
    // Future topics are estimates. Only today's open action can reserve real questions.
    for(let i=0;i<topics.length && slot.topics.length<n;i++){
      const topic=topics[(turn+i)%topics.length];
      if(!used.has(topic.kind)) slot.topics.push(topic);
    }
    turn+=slot.quota;
  }
  return {slots,days,remaining:remaining.length,missing:remaining.length-allocated};
}
