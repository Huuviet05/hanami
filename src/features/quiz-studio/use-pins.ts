"use client";
import {useState,useSyncExternalStore} from "react";
import {publicPins} from "./discovery";

const key="hanami:public-quiz-pins:1";
function snapshot(){
  try{return localStorage.getItem(key);}catch{return null;}
}
function subscribe(change:()=>void){
  window.addEventListener("storage",change);
  window.addEventListener(key,change);
  return ()=>{
    window.removeEventListener("storage",change);
    window.removeEventListener(key,change);
  };
}

// Only public course IDs and published quiz IDs. No account, nickname or private title.
export function usePins(){
  const raw=useSyncExternalStore(subscribe,snapshot,()=>null);
  const [failed,setFailed]=useState(false);
  function toggle(id:string){
    const ids=publicPins(snapshot());
    const next=ids.includes(id)?ids.filter(v=>v!==id):[id,...ids];
    if(next.length>200){setFailed(true);return;}
    try{
      localStorage.setItem(key,JSON.stringify(next));
      setFailed(false);
      window.dispatchEvent(new Event(key));
    }catch{setFailed(true);}
  }
  return {pins:publicPins(raw),toggle,failed};
}
