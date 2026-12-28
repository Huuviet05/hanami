import {useCallback,useEffect,useRef,useState} from "react";
import {variants} from "./outfit";
import type {SavedLook} from "./entry";

type Status="ready"|"loading"|"saving"|"saved"|"conflict"|"unavailable"|"failed"|"expired";
type State=SavedLook&{status:Status};
type Change={avatar:number;revision:number};
export type Closet=ReturnType<typeof useOutfit>;

export function useOutfit(account:string|undefined,initial:SavedLook|undefined,enabled:boolean){
  const [info,set]=useState<State>({progress:initial?.progress,avatar:initial?.avatar??0,revision:initial?.revision??0,
    status:account&&!initial?"loading":"ready"});
  const serial=useRef(0);
  const saving=useRef(false);
  const pending=useRef<Change|null>(null);
  const sync=useCallback(async(change?:Change)=>{
    if(!account){
      if(change)set({...change,status:"ready"});
      return true;
    }
    if(saving.current)return false;
    const token=++serial.current;
    if(change){
      pending.current=change;
      saving.current=true;
      set(old=>({...old,status:"saving"}));
    }
    try{
      const res=await fetch("/api/v1/live/outfit",{method:"POST",headers:{"Content-Type":"application/json"},
        cache:"no-store",body:JSON.stringify({account,change}),signal:AbortSignal.timeout(8500)});
      if(token!==serial.current)return false;
      if(res.status===401||res.status===403){
        pending.current=null;
        set({status:"expired",avatar:0,revision:0});
        return false;
      }
      const data=await res.json();
      if(token!==serial.current)return false;
      if(!res.ok||!Number.isInteger(data.avatar)||data.avatar<0||data.avatar>=variants||
        !Number.isInteger(data.revision)||data.revision<0||typeof data.conflict!=="boolean")throw Error();
      if(change)pending.current=null;
      set(old=>data.revision<old.revision?old:{
        avatar:data.avatar,revision:data.revision,progress:data.progress,
        status:data.conflict?"conflict":change?"saved":
          old.status==="conflict"&&data.revision===old.revision?"conflict":"ready",
      });
      return !data.conflict;
    }catch{
      if(token===serial.current)set(old=>({...old,status:change?"failed":"unavailable"}));
      return false;
    }finally{if(change)saving.current=false;}
  },[account]);

  useEffect(()=>{
    if(!enabled||!account)return;
    const update=()=>{if(!document.hidden&&!pending.current)void sync();};
    update();
    const timer=setInterval(update,20000);
    window.addEventListener("focus",update);
    window.addEventListener("online",update);
    document.addEventListener("visibilitychange",update);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",update);
      window.removeEventListener("focus",update);
      window.removeEventListener("online",update);
    };
  },[enabled,account,sync]);
  const locked=["loading","saving","expired","unavailable"].includes(info.status);
  return {...info,member:!!account,locked,save:sync,
    retry:async()=>{
      const draft=pending.current;
      if(await sync(draft??undefined))return draft?.avatar;
    }};
}
