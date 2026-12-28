import type {durations} from "./timing";

export type Seconds=typeof durations[number];
export const presets=[
  {label:"Khởi động",count:5,seconds:10},
  {label:"Tiêu chuẩn",count:10,seconds:20},
  {label:"Chuyên sâu",count:20,seconds:30},
] as const;

export function pinFromText(raw:string){
  const text=raw.normalize("NFKC").trim();
  let digits=text;
  if(/^https?:\/\//i.test(text)){
    try{
      const url=new URL(text);
      if(url.pathname!=="/phong"||url.searchParams.getAll("pin").length!==1)return "";
      digits=url.searchParams.get("pin")??"";
    }catch{return "";}
  }
  digits=digits.replace(/[\s-]/g,"");
  return /^\d{8}$/.test(digits)?digits:"";
}

export function responseTime(count:number,seconds:Seconds) {
  const total=count*seconds;
  const mins=Math.floor(total/60);
  return [Math.floor(mins/60),mins%60,total%60].map(n=>String(n).padStart(2,"0")).join(":");
}
