import { layout, names, type Kind, type Overview, type Receipt } from "../coach/plan";

// Planning priors in seconds, not exam rules. Never change the real exam deadline.
export const defaults:Record<Kind,number>={
  V1:28,V2:30,V3:50,V4:38,V5:60,G1:55,G2:80,G3:95,R1:90,R2:108,R3:135,R4:110,
  L1:85,L2:85,L3:100,L4:45,L5:28,
};
export type Pace={seconds:number;count:number;source:"active"|"mixed"|"drill"|"section"|"default"};
export type Speeds=Record<Kind,Pace>;
type Sample={seconds:number;count:number;stamp:string};
const all=Object.keys(names) as Kind[];
const median=(a:number[])=>{
  const values=[...a].sort((x,y)=>x-y);
  const i=Math.floor(values.length/2);
  return values.length%2?values[i]:(values[i-1]+values[i])/2;
};
const valid=(x:number,kind:Kind)=>Number.isFinite(x) && x>=2 && x<=Math.max(150,defaults[kind]*3);
const section=(kind:Kind)=>kind[0]==="V"?0:kind[0]==="L"?2:1;

function drillSample(d:Receipt,ms?:number[]) {
  const n=d.positions.length;
  if(d.status!=="done" || !d.ended_at || !n)return;
  const measured=ms?.length===1;
  const elapsed=measured?ms[0]:Date.parse(d.ended_at)-Date.parse(d.created_at);
  const seconds=elapsed/1000/n;
  // Old sessions may include pauses or even span different days.
  if(!valid(seconds,d.kind) || (!measured && (seconds<defaults[d.kind]*.3 || seconds>defaults[d.kind]*1.8)))return;
  return {seconds,count:n,stamp:d.ended_at,measured};
}

export function estimate({papers,drills,activity={}}:Overview):Speeds {
  const samples=new Map<Kind,Sample[]>();
  const historical=new Map<Kind,Sample[]>();
  const scales:number[][]=[[],[],[]];
  function add(map:Map<Kind,Sample[]>,kind:Kind,s:Sample) {
    const list=map.get(kind)??[];
    list.push(s);map.set(kind,list);
  }
  for(const paper of papers) {
    const ms=activity[paper.id];
    const groups=layout(paper.period);
    for(const stage of [0,1,2]){
      const part=groups.filter(g=>section(g.kind)===stage);
      const length=part.reduce((n,g)=>n+g.length,0);
      const count=paper.states.slice(part[0].start,part[0].start+length).replaceAll("B","").length;
      const expected=part.reduce((n,g)=>n+g.length*defaults[g.kind],0);
      const scale=paper.elapsed?.[stage]/expected;
      if(count>=length*.8 && scale>=.3 && scale<=2 && scales[stage].length<5) scales[stage].push(scale);
    }
    if(ms?.length!==paper.states.length)continue;
    for(const {kind,start,length} of groups) {
      // Keep reading time for a shared passage with the answers for that passage.
      const width=kind==="R2"?3:["G3","R3","R4"].includes(kind)?length:1;
      const values:number[]=[];
      for(let i=start;i<start+length;i+=width) {
        if(paper.states.slice(i,i+width).includes("B"))continue;
        const seconds=ms.slice(i,i+width).reduce((a,b)=>a+b,0)/1000/width;
        if(valid(seconds,kind)) for(let j=0;j<width;j++)values.push(seconds);
      }
      if(values.length) add(samples,kind,{seconds:median(values),count:values.length,stamp:paper.ended});
    }
  }
  for(const d of drills) {
    const sample=drillSample(d,activity[d.id]);
    if(sample)add(sample.measured?samples:historical,d.kind,sample);
  }
  function speed(kind:Kind):Pace {
    const stage=scales[section(kind)];
    const base=defaults[kind]*(stage.length?median(stage):1);
    const recent=(map:Map<Kind,Sample[]>)=>(map.get(kind)??[]).sort((a,b)=>Date.parse(b.stamp)-Date.parse(a.stamp)).slice(0,5);
    const prior=recent(historical);
    const initial=prior.length?median(prior.map(s=>s.seconds)):base;
    const records=recent(samples);
    if(!records.length)return {seconds:Math.round(initial),count:0,source:prior.length?"drill":stage.length?"section":"default"};
    const count=records.reduce((n,s)=>n+s.count,0);
    const actual=median(records.map(s=>s.seconds));
    const weight=Math.min(1,count/3);
    return {seconds:Math.round(actual*weight+initial*(1-weight)),count,source:count>=3?"active":"mixed"};
  }
  return Object.fromEntries(all.map(k=>[k,speed(k)])) as Speeds;
}

// Count the whole completed drill against today's budget, even if too slow
// to include in the long-term speed estimate.
export function spent(d:Receipt,overview:Overview,speeds:Speeds) {
  const ms=overview.activity?.[d.id]?.[0];
  if(ms && ms>=2000*d.positions.length)return Math.ceil(ms/1000);
  const sample=drillSample(d);
  return Math.ceil((sample?.seconds??speeds[d.kind].seconds)*d.positions.length);
}
