import { useCallback, useEffect, useRef, useState } from "react";
import {windowMs} from "./timing";
import type { Command, Failure, Reply, View } from "./model";

export function useRoom(initialPin: string) {
  const [view,setView] = useState<View>();
  const [failure,setFailure] = useState<Failure>();
  const [busy,setBusy] = useState(false);
  const [remaining,setRemaining] = useState(0);
  const [disconnected,setDisconnected]=useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clock = useRef(0);
  const serial = useRef(0);
  const locked = useRef(false);
  const active=useRef({id:"",ms:0,from:0});
  const playing=!!view&&view.phase==="playing"&&!view.paused&&view.answer===undefined&&remaining>0&&remaining<=windowMs(view);
  const round=view?.pin+":"+view?.turn;
  useEffect(()=>{
    if(!playing)return;
    if(active.current.id!==round)active.current={id:round,ms:0,from:0};
    const track=active.current;
    function stop(){
      if(track.from)track.ms+=Math.max(0,performance.now()-track.from);
      track.from=0;
    }
    function update(){
      stop();
      if(!document.hidden&&navigator.onLine)track.from=performance.now();
    }
    update();
    const events=["online","offline","pageshow","pagehide"];
    document.addEventListener("visibilitychange",update);
    for(const name of events)window.addEventListener(name,name==="pagehide"?stop:update);
    return ()=>{
      document.removeEventListener("visibilitychange",update);
      for(const name of events)window.removeEventListener(name,name==="pagehide"?stop:update);
      stop();
    };
  },[playing,round]);
  const send = useCallback(async function send(cmd:Command):Promise<void> {
    if (locked.current) return;
    const poll = cmd.action==="read";
    const token = ++serial.current;
    clearTimeout(timer.current);
    if (!poll) { locked.current = true; setBusy(true); setFailure(undefined); }
    const schedule = (pin: string, ms: number) => {
      timer.current = setTimeout(()=>void send({action:"read",pin}),ms);
    };
    try {
      const sentAt=performance.now();
      if(cmd.action==="answer"){
        const {ms,from}=active.current;
        cmd={...cmd,activeMs:Math.max(0,Math.min(70000,Math.round(ms+(from?performance.now()-from:0))))};
      }
      const res = await fetch("/api/v1/live",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(cmd),signal:AbortSignal.timeout(12000)});
      const data:Reply = await res.json();
      if (serial.current!==token) return;
      if ("error" in data) {
        setDisconnected(data.error==="unavailable");
        if (["needJoin","expired","removed","closed"].includes(data.error)) {
          setView(undefined);
          if (cmd.action==="leave" || cmd.action==="close") history.replaceState(null,"","/phong");
        } else if ("pin" in cmd && cmd.action!=="join") schedule(cmd.pin,1800);
        setFailure(data.error==="needJoin" ? undefined : data.error);
        return;
      }
      setDisconnected(!navigator.onLine);
      const v = data.view;
      if (location.search!=="?pin="+v.pin) history.replaceState(null,"","/phong?pin="+v.pin);
      const received=performance.now();
      const left=v.end-v.now-(v.paused?0:Math.min(500,(received-sentAt)/2));
      clock.current=received+left;
      setRemaining(left);
      setView(v);
      setFailure(undefined);
      if (v.phase!=="closed" && v.phase!=="finished") {
        const delay = v.phase==="playing" ? Math.min(1500, v.end-v.now+40) : 1900;
        schedule(v.pin, Math.max(200,delay));
      }
    } catch {
      if (serial.current!==token) return;
      setDisconnected(true);setFailure("unavailable");
      if ("pin" in cmd && cmd.action!=="join") schedule(cmd.pin,2200);
    } finally {
      if (!poll) { locked.current=false; setBusy(false); }
    }
  },[]);
  useEffect(()=>{
    const cancel = () => { serial.current += 1; clearTimeout(timer.current); };
    if (initialPin) void send({action:"read",pin:initialPin});
    return cancel;
  },[initialPin,send]);
  useEffect(()=>{
    if (view?.phase!=="playing"||view.paused) return;
    const id=setInterval(()=>setRemaining(clock.current-performance.now()),125);
    return ()=>clearInterval(id);
  },[view?.phase,view?.paused]);
  const pin=view?.pin,match=view?.match;
  const watching=!!pin&&view?.phase!=="closed"&&view?.phase!=="finished";
  useEffect(()=>{
    if(!pin||!watching)return;
    const sync=()=>{
      if(!document.hidden&&navigator.onLine&&!locked.current)void send({action:"read",pin});
    };
    const offline=()=>setDisconnected(true);
    window.addEventListener("online",sync);
    window.addEventListener("offline",offline);
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      window.removeEventListener("online",sync);
      window.removeEventListener("offline",offline);
      document.removeEventListener("visibilitychange",sync);
    };
  },[pin,watching,send]);
  useEffect(()=>{
    if(!pin||!match||view?.phase!=="finished")return;
    let stopped=false;
    let handle:ReturnType<typeof setTimeout>;
    async function signal(){
      const seen=serial.current;
      try{
        if(document.hidden||locked.current)return;
        const res=await fetch("/api/v1/live",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({action:"signal",pin,match}),signal:AbortSignal.timeout(6500)});
        const data=await res.json();
        if(stopped||seen!==serial.current||locked.current)return;
        if(data.error==="closed"||data.error==="expired"){
          stopped=true;
          setView(old=>old&&{...old,review:undefined,match:undefined});
        }else if("review" in data){
          setDisconnected(false);
          setView(old=>old&&old.review!==(data.review??undefined)?{...old,review:data.review??undefined}:old);
        }else setDisconnected(true);
      }catch{if(!stopped&&seen===serial.current)setDisconnected(true);}
      finally{if(!stopped)handle=setTimeout(signal,1900);}
    }
    handle=setTimeout(signal,1700);
    return ()=>{stopped=true;clearTimeout(handle);};
  },[pin,match,view?.phase]);
  return {view,busy,failure,remaining,send,disconnected};
}
export type Controls = {view: View; busy: boolean; send: (cmd:Command)=>void};
