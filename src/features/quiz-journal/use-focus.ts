"use client";
import {useEffect,useRef} from "react";
import type {Spans} from "./model";

// Calibrate performance.now() once per page. Browser clock changes do not change the spans.
const endpoint="/api/v1/quiz-time";
let calibration:Promise<number|null>|undefined;
function anchor(){
  if(!calibration){
    const before=performance.now();
    calibration=fetch(endpoint,{cache:"no-store",signal:AbortSignal.timeout(3000)})
      .then(async r=>{
        const midpoint=(before+performance.now())/2;
        const body=await r.json();
        if(!r.ok||!Number.isSafeInteger(body.now))throw Error();
        return body.now-midpoint;
      }).catch(()=>{calibration=undefined;return null;});
  }
  return calibration;
}
export function useFocus(key:string,paused:boolean,attempt?:string){
  const buffer=useRef<{key:string;spans:Spans}>({key:"",spans:[]});
  const unsent=useRef(new Map<string,Spans>());
  const sending=useRef(new Set<Promise<void>>());
  const stop=useRef<()=>void>(()=>{});
  useEffect(()=>{
    if(!key)return;
    if(buffer.current.key!==key)buffer.current={key,spans:[]};
    if(paused)return;
    const current=buffer.current;
    void anchor();
    let start:number|undefined;
    function resume(){
      if(document.visibilityState==="visible"&&navigator.onLine&&start===undefined)start=performance.now();
    }
    // Keep unsent ranges by item across navigation within this attempt.
    // Replays after ambiguous network failures are safe because the RPC unions ranges.
    function drain(){
      if(!attempt||!navigator.onLine)return;
      const waiting=unsent.current;
      for(const [itemId,batch] of waiting){
        waiting.delete(itemId);
        const send=anchor().then(async offset=>{
          if(offset===null)throw Error();
          const spans=convert(batch,offset);
          const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},
            body:JSON.stringify({id:attempt,itemId,spans}),keepalive:true,signal:AbortSignal.timeout(3500)});
          if(!res.ok)throw Error();
        }).catch(()=>{waiting.set(itemId,batch.concat(waiting.get(itemId)??[]).slice(-512));});
        sending.current.add(send);
        void send.finally(()=>sending.current.delete(send));
      }
    }
    function close(){
      if(start!==undefined){
        current.spans.push([start,performance.now()]);
        start=undefined;
      }
      if(!attempt)return;
      if(current.spans.length){
        const queue=unsent.current;
        queue.set(key,(queue.get(key)??[]).concat(current.spans.splice(0)));
      }
      drain();
    }
    const reconnect=()=>{drain();resume();};
    const visibility=()=>document.hidden?close():resume();
    stop.current=close;
    resume();
    document.addEventListener("visibilitychange",visibility);
    window.addEventListener("offline",close);
    window.addEventListener("online",reconnect);
    window.addEventListener("pagehide",close);
    window.addEventListener("pageshow",resume);
    const timer=attempt?window.setInterval(()=>{close();resume();},20000):undefined;
    return ()=>{
      close();stop.current=()=>{};
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange",visibility);
      window.removeEventListener("offline",close);
      window.removeEventListener("online",reconnect);
      window.removeEventListener("pagehide",close);
      window.removeEventListener("pageshow",resume);
    };
  },[key,paused,attempt]);
  return async()=>{
    stop.current();
    if(attempt){await Promise.allSettled([...sending.current]);return [];}
    const offset=await anchor();
    return offset===null?[]:convert(buffer.current.spans,offset);
  };
}
function convert(spans:Spans,offset:number):Spans{
  return spans.slice(-512).map(([a,b])=>[Math.round(a+offset),Math.round(b+offset)]);
}
