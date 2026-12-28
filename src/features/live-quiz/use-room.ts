import { useCallback, useEffect, useRef, useState } from "react";
import type { Command, Failure, Reply, View } from "./model";

export function useRoom(initialPin: string) {
  const [view,setView] = useState<View>();
  const [failure,setFailure] = useState<Failure>();
  const [busy,setBusy] = useState(false);
  const [remaining,setRemaining] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const clock = useRef(0);
  const serial = useRef(0);
  const locked = useRef(false);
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
      const res = await fetch("/api/v1/live",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(cmd),signal:AbortSignal.timeout(12000)});
      const data:Reply = await res.json();
      if (serial.current!==token) return;
      if ("error" in data) {
        if (["needJoin","expired","removed","closed"].includes(data.error)) {
          setView(undefined);
          if (cmd.action==="leave" || cmd.action==="close") history.replaceState(null,"","/phong");
        } else if ("pin" in cmd && cmd.action!=="join") schedule(cmd.pin,1800);
        setFailure(data.error==="needJoin" ? undefined : data.error);
        return;
      }
      const v = data.view;
      if (location.search!=="?pin="+v.pin) history.replaceState(null,"","/phong?pin="+v.pin);
      clock.current = performance.now() + v.end-v.now;
      setRemaining(v.end-v.now);
      setView(v);
      setFailure(previous=>!poll || previous==="unavailable" ? undefined : previous);
      if (v.phase!=="closed" && v.phase!=="finished") {
        const delay = v.phase==="playing" ? Math.min(1500, v.end-v.now+40) : 1900;
        schedule(v.pin, Math.max(200,delay));
      }
    } catch {
      if (serial.current!==token) return;
      setFailure("unavailable");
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
    if (view?.phase!=="playing") return;
    const id=setInterval(()=>setRemaining(clock.current-performance.now()),125);
    return ()=>clearInterval(id);
  },[view?.phase]);
  return {view,busy,failure,remaining,send};
}
export type Controls = {view: View; busy: boolean; send: (cmd:Command)=>void};
