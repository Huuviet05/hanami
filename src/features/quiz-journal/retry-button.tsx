import {useState} from "react";
import {useRouter} from "next/navigation";
import {RotateCcw} from "lucide-react";
import {Button,buttonVariants} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import {base,canRetry,type Report} from "./model";

export function RetryButton({report,classic}:{report:Report;classic:boolean}){
  const tr=useI18n(),router=useRouter();
  const eligible=report.items.filter(i=>!i.removed&&(!classic||i.mistake));
  const wrong=eligible.filter(i=>i.outcome==="wrong").length;
  const blank=eligible.filter(i=>i.outcome==="blank").length;
  const [include,setInclude]=useState(!wrong);
  const [busy,setBusy]=useState(false),[failed,setFailed]=useState(false);
  const [key,setKey]=useState("");
  const count=wrong+(include?blank:0);
  async function begin(){
    if(busy)return;
    setBusy(true);setFailed(false);
    const request_id=key||crypto.randomUUID();
    setKey(request_id);
    try{
      const ids=eligible.filter(i=>canRetry(i,include)).map(i=>i.mistake);
      const res=await fetch("/api/v1/attempts",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({mode:"mistake",mistake_ids:ids,request_id})});
      const data=await res.json();
      if(!res.ok||!data.attempt_id)throw Error();
      router.push("/luyen-tap/"+data.attempt_id);
    }catch{setBusy(false);setFailed(true);}
  }
  if(!count)return null;
  const label=<><RotateCcw/>{tr("Luyện lại {0} câu",count)}</>;
  return <div className="jr-retry">
    {wrong>0&&blank>0&&<label className="studio-check"><input type="checkbox" checked={include} disabled={busy}
      onChange={e=>{setInclude(e.target.checked);setKey("");}}/>{tr("Gồm cả câu bỏ trống")}</label>}
    {classic?<Button disabled={busy} onClick={begin}>{label}</Button>:
      <a className={buttonVariants()} href={base+"/"+report.id+"/luyen-lai?blank="+Number(include)}>{label}</a>}
    {failed&&<p role="alert">{tr("Chưa tạo được lượt luyện lại.")}</p>}
  </div>;
}
