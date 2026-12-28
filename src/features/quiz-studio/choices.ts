// Single choice is a zero-based index (including legacy quizzes). Multi uses one bit per option.
export type Format = { kind?: "single" | "multi" | "boolean"; options: string[] };

export function includesOption(q:Format, value:number | undefined, index:number) {
  if (value===undefined || value<0) return false;
  return q.kind==="multi" ? !!(value & (1 << index)) : value===index;
}
export function toggleChoice(q:Format, value:number, index:number) {
  if(q.kind!=="multi") return index;
  const mask=Math.max(0,value) ^ (1 << index);
  return mask || -1;
}
export function validChoice(q:Format, choice:number) {
  return Number.isInteger(choice) && (q.kind==="multi"
    ? choice>0 && choice<(1<<q.options.length)
    : choice>=0 && choice<q.options.length);
}
export function validKey(q:Format, choice:number) {
  if (!validChoice(q,choice)) return false;
  if(q.kind==="boolean") return q.options.length===2 && q.options[0]==="Đúng" && q.options[1]==="Sai";
  if(q.options.length!==4) return false;
  return q.kind!=="multi" || (choice!==15 && (choice & (choice-1))!==0);
}
export function labelsFor(q:Format, choice:number) {
  return q.options.filter((_,i)=>includesOption(q,choice,i));
}
