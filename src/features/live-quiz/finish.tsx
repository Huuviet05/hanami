import {Recap} from "./recap";
import {QuizReceipt} from "@/features/live-quiz/rewards";
import {useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {Archive,MonitorPlay,RefreshCw,RotateCcw} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useI18n} from "@/i18n/client";
import {Choices} from "./choices";
import {DownloadReport} from "./download";
import {missedBy,difficult} from "./insights";
import type {Controls} from "./use-room";
import type {Report} from "./report";

function GuestRetry({items,close}:{items:Report["items"];close:()=>void}){
  const tr=useI18n();
  const [index,go]=useState(0);
  const [answer,choose]=useState<number>();
  const [score,add]=useState(0);
  const item=items[index];
  return <div className="live-panel surface arena-practice">
    <header className="live-line"><strong>{tr("Luyện lại câu sai")} · {index+1}/{items.length}</strong>
      <Button variant="ghost" onClick={close}>{tr("Quay lại bảng điểm")}</Button></header>
    <h2 lang="ja">{item.question.prompts[0]}</h2>
    <Choices key={index} q={item.question} answer={answer} correct={answer===undefined?undefined:item.correct}
      disabled={answer!==undefined} submit={value=>{choose(value);if(value===item.correct)add(n=>n+1);}}/>
    {answer!==undefined&&<>
      <p role="status">{tr(answer===item.correct?"Chính xác":"Chưa đúng")} · {tr("{0}/{1} câu đúng",score,index+1)}</p>
      {item.reading&&<p lang="ja">{item.reading}</p>}
      {item.explanation&&<p lang="vi">{item.explanation}</p>}
      <Button onClick={()=>{if(index+1===items.length)close();else{go(index+1);choose(undefined);}}}>
        {tr(index+1===items.length?"Hoàn tất":"Câu tiếp theo")}</Button>
    </>}
  </div>;
}

export function Finish({view:v,send,busy,signedIn}:{signedIn:boolean}&Controls){
  const tr=useI18n();
  const router=useRouter();
  const [retry,start]=useState(false);
  const [saving,save]=useState(false),[failed,error]=useState(false);
  const missed=missedBy(v.report!,v.me);
  async function store(practice:boolean){
    if(saving)return;
    save(true);error(false);
    try{
      const res=await fetch("/api/v1/live",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action:"save-result",pin:v.pin,match:v.match})});
      const data=await res.json();
      if(!res.ok||data.saved!==v.me)throw Error();
      const href="/quiz/luot-lam/"+data.saved;
      router.push(practice?href+"/luyen-lai?blank=1":href);
    }catch{save(false);error(true);}
  }
  return <div className="arena-finish">
    <Recap report={v.report!} me={v.me}/>
    {signedIn&&v.match&&<QuizReceipt event={v.match} kind="live"/>}
    {retry?<GuestRetry items={missed} close={()=>start(false)}/>:<>
      <div className="arena-actions">
        {v.host&&v.match&&<Button disabled={busy} onClick={()=>send({action:"review",pin:v.pin,match:v.match!,index:difficult(v.report!)[0].index})}>
          <MonitorPlay/>{tr("Chữa bài cùng nhau")}</Button>}
        {!!missed.length&&<Button variant={v.host?"outline":"default"} disabled={saving||busy}
          onClick={()=>signedIn&&v.match?store(true):start(true)}><RotateCcw/>{tr("Luyện lại {0} câu",missed.length)}</Button>}
        {signedIn&&v.match&&<Button variant="outline" disabled={saving||busy} onClick={()=>store(false)}>
          <Archive/>{tr("Lưu vào lượt làm")}</Button>}
        {v.reportId&&<DownloadReport id={v.reportId}/>}
      </div>
      {failed&&<p role="alert">{tr("Chưa lưu được lượt làm. Hãy thử lại.")}</p>}
      {!!missed.length&&<p className="live-muted">{tr("Luyện riêng các câu sai và bỏ trống. Điểm trận đấu giữ nguyên.")}</p>}
      <div className="live-line">
        {v.reportId&&<Link className="live-link" href={"/quiz/bao-cao/"+v.reportId}>{tr("Mở báo cáo đã lưu")}</Link>}
        {v.host&&v.match&&<Button variant="ghost" disabled={busy} onClick={()=>send({action:"replay",match:v.match!,pin:v.pin})}>
          <RefreshCw/>{tr("Tạo PIN mới với cùng bộ câu")}</Button>}
      </div>
    </>}
  </div>;
}
