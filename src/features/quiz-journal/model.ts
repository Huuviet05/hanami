import {z} from "zod";
export const windows=z.array(z.tuple([z.int().positive(),z.int().positive()])).max(512);
export type Spans=z.infer<typeof windows>;
export function duration(spans:Spans,now:number){
  let end=0,total=0;
  for(const [a,b] of [...spans].sort((x,y)=>x[0]-y[0])){
    const until=Math.min(b,now);
    total+=Math.max(0,until-Math.max(end,a,now-86400000));
    end=Math.max(end,until);
  }
  return total||null;
}
export const kinds={single:"Chọn một",multi:"Chọn nhiều",pairs:"Ghép cặp",boolean:"Đúng/sai"};
export const outcomes={correct:"Đúng",wrong:"Sai",blank:"Bỏ trống"};
export type Entry={
  prompts:string[];options:string[];kind:keyof typeof kinds;direction:"vi"|"ja";skill?:string;
  correct:number[];selected:number[];outcome:keyof typeof outcomes;ms:number|null;hints:number;
  explanation:string;mistake?:string|null;removed?:boolean;readings?:string[];note?:string;
};
export type Summary={id:string;title:string|null;mode:string;total:number;correct:number;ended:string};
export type Report=Pick<Summary,"id"|"mode"|"ended"|"title">&{items:Entry[]};
export function statistics(items:Entry[]){
  const measured=items.filter(q=>q.ms!=null&&q.ms>0);
  const correct=items.filter(q=>q.outcome==="correct");
  const wrong=items.filter(q=>q.outcome==="wrong").length;
  return {percent:items.length?Math.round(100*correct.length/items.length):null,
    correct:correct.length,wrong,blank:items.length-wrong-correct.length,
    assisted:correct.filter(q=>q.hints>0).length,measured:measured.length,
    average:measured.length?measured.reduce((n,q)=>n+(q.ms??0),0)/measured.length:null};
}
export function canRetry(item:Entry,includeBlank:boolean){
  return !item.removed && (item.outcome==="wrong" || (includeBlank&&item.outcome==="blank"));
}
export const journalError="Chưa lưu được lượt làm. Hãy thử lại.";
export const base="/quiz/luot-lam";
