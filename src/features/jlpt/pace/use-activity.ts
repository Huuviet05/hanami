import { useLayoutEffect, useState } from "react";
import { activityClock } from "./activity";

export function useActivity(size:number,index:number) {
  const [clock]=useState(()=>activityClock(size));
  useLayoutEffect(()=>{
    const visibility=()=>clock.visibility(!document.hidden);
    const events=["pointerdown","keydown","scroll","timeupdate"] as const;
    visibility();
    document.addEventListener("visibilitychange",visibility);
    for(const event of events) document.addEventListener(event,clock.touch,{capture:true,passive:true});
    return ()=>{
      clock.visibility(false);
      document.removeEventListener("visibilitychange",visibility);
      for(const event of events)document.removeEventListener(event,clock.touch,true);
    };
  },[clock]);
  useLayoutEffect(()=>{clock.select(index);},[clock,index]);
  return clock;
}
