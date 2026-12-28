import {useEffect,useState} from "react";
import {FastForward,Hand,Timer} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import type {Controls} from "./use-room";

export function Pace({seconds,change}:{seconds:number;change:(value:number)=>void}){
  const tr=useI18n();
  return <label className="round-pace" title={tr("Tự chuyển sau khi công bố đáp án. Câu cuối do bạn kết thúc.")}>
    {seconds?<FastForward size={17}/>:<Hand size={17}/>}
    <select aria-label={tr("Chuyển câu")} value={seconds} onChange={e=>change(Number(e.target.value))}>
      <option value="0">{tr("Chuyển thủ công")}</option>
      {[5,10,15].map(t=><option key={t} value={t}>{tr("Tự chuyển sau {0}s",t)}</option>)}
    </select>
  </label>;
}

// Only run for a mounted, visible host reveal. A poll doesn't restart the clock.
// Sending a command, hiding this tab or losing connectivity resets the reading window.
export function AutoNext({view,send,seconds,stop}:Pick<Controls,"view"|"send">&{seconds:number;stop:()=>void}){
  const tr=useI18n();
  const {pin,turn}=view;
  const [left,show]=useState(seconds);
  useEffect(()=>{
    let end=performance.now()+seconds*1000;
    function reset(){end=performance.now()+seconds*1000;show(seconds);}
    const timer=setInterval(()=>{
      if(document.hidden||!navigator.onLine||document.querySelector('[role="dialog"]')){reset();return;}
      const next=Math.ceil((end-performance.now())/1000);
      if(next>0){show(next);return;}
      clearInterval(timer);
      send({action:"next",pin,turn});
    },200);
    document.addEventListener("visibilitychange",reset);
    window.addEventListener("online",reset);
    return ()=>{
      clearInterval(timer);
      document.removeEventListener("visibilitychange",reset);
      window.removeEventListener("online",reset);
    };
  },[pin,turn,send,seconds]);
  return <div className="round-advance">
    <span role="timer"><Timer size={17}/>{tr("Tự chuyển sau {0}s",left)}</span>
    <Button type="button" variant="outline" onClick={stop}>{tr("Dừng tự chuyển")}</Button>
  </div>;
}
