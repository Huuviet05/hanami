export const graceMs=5000;
export const extensionMs=10000;
export const durations=[10,20,30,60] as const;
export const maxBonus=20;
type Timing={seconds:number;bonus:boolean;grace?:boolean;extended?:boolean};

export function windowMs(v:Timing){
  return v.seconds*1000+(v.extended?extensionMs:0);
}
export function clockState(v:Timing,remaining:number){
  const waiting=remaining-windowMs(v);
  return {wait:Math.max(0,Math.ceil(waiting/1000)),elapsed:Math.max(0,-waiting)};
}
// Extend the submission window, never the bonus window. Older rooms have no grace flag.
export function speed(v:Timing,elapsed:number){
  const hold=v.grace?graceMs:0;
  const full=v.seconds*1000;
  const fraction=Math.max(0,Math.min(1,(full-elapsed)/(full-hold)));
  return {fraction,bonus:v.bonus?Math.floor(maxBonus*fraction):0};
}
