"use client";
import Link from "next/link";
import {useCallback,useEffect,useRef,useState} from "react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {Choices} from "../live-quiz/choices";
import {Invite} from "../live-quiz/invite";
import {Results} from "../live-quiz/results";
import {problems,type View,type Request} from "./model";
import {participate} from "./actions";

export function AssignmentRoom({id,signedIn}:{id:string;signedIn:boolean}){
  const tr=useI18n();
  const [v,setView]=useState<View>();
  const [failure,setFailure]=useState("");
  const [name,setName]=useState("");
  const [busy,setBusy]=useState(false),[confirm,setConfirm]=useState(false);
  const locked=useRef(false);
  const version=useRef(0);
  const send=useCallback(async(cmd:Request)=>{
    if(locked.current)return;
    const current=++version.current;
    const write=cmd.op!=="read";
    if(write){locked.current=true;setBusy(true);}
    try{
      const reply=await participate(id,cmd);
      if(version.current!==current)return;
      if("error" in reply)return setFailure(problems[reply.error]);
      setView(reply.view);
      setFailure("");
    }catch{setFailure(problems.unavailable);}
    finally{if(write){locked.current=false;setBusy(false);}}
  },[id]);
  useEffect(()=>{
    const refresh=()=>{if(!document.hidden)void send({op:"read"});};
    if(!v){refresh();return;}
    if(v.closed)return;
    // A turn is advanced by a write, not polling. Sleeping tabs recheck on return.
    const ms=Math.min(v.end-v.now+100,v.host?12000:v.question?60000:30000);
    const timer=setInterval(refresh,Math.max(500,ms));
    document.addEventListener("visibilitychange",refresh);
    return ()=>{clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[send,v]);
  return <div className="live-wrap">
    <Link className="live-link" href={v?.host?"/quiz/bai-giao":"/quiz"}>{tr(v?.host?"Bài đã giao":"Thư viện quiz")}</Link>
    {failure && <div className="live-notice"><p role="alert">{tr(failure)}</p>
      <Button variant="ghost" onClick={()=>send({op:"read"})}>{tr("Thử lại")}</Button></div>}
    {!v ? !failure && <p role="status">{tr("Đang tải…")}</p>:<>
      <header><h1>{v.title}</h1>
        <p className="live-muted">{tr(v.closed?"Đã kết thúc":"Hạn nộp")} · {new Date(v.end).toLocaleString(tr.locale,{timeZone:"Asia/Ho_Chi_Minh"})} (UTC+7) · {tr("{0} câu",v.count)}</p>
      </header>
      {v.host && !v.closed && <Invite path={"/phong/bai/"+id}>
        <h2>{tr("Giao bài tự làm")}</h2>
        <p>{tr("Chia sẻ liên kết để mỗi người tự làm trước hạn. Bạn có thể thoát sau khi giao bài.")}</p>
      </Invite>}
      {v.host && !v.closed && <section className="surface live-panel">
        <h2>{tr("Tiến độ nộp bài")} · {v.members?.length}/30</h2>
        <p className="live-muted">{tr("Đáp án và báo cáo chỉ mở khi hết hạn hoặc chủ phòng kết thúc bài.")}</p>
        <div>{v.members?.map(p=><div className="live-row" key={p.name}>
          <strong>{p.name}</strong><span>{p.count}/{v.count}</span>
          <span>{tr(p.count===v.count?"Đã nộp":"Đang làm")}</span>
        </div>)}</div>
        <div className="live-line">
          <Button variant="outline" disabled={busy} onClick={()=>send({op:"read"})}>{tr("Làm mới")}</Button>
          <Button disabled={busy} onClick={()=>setConfirm(true)}>{tr("Kết thúc bài")}</Button>
        </div>
        <Dialog open={confirm} title={tr("Kết thúc bài cho mọi người?")} onClose={()=>setConfirm(false)}>
          <p>{tr("Không thể trả lời thêm sau khi kết thúc. Câu chưa làm được tính là bỏ trống.")}</p>
          <div className="live-line">
            <Button variant="outline" onClick={()=>setConfirm(false)}>{tr("Hủy")}</Button>
            <Button disabled={busy} onClick={()=>{setConfirm(false);void send({op:"close"});}}>{tr("Xác nhận")}</Button>
          </div>
        </Dialog>
      </section>}
      {v.closed ? v.report?<Results selfPaced data={v.report} host={v.host}/>:<p>{tr(v.host?"Chưa có người tham gia.":"Bài đã kết thúc.")}</p>:
        !v.host && (v.turn===undefined?<section className="surface live-panel">
          <label>{tr("Tên hiển thị")}<input required value={name} maxLength={20} autoComplete="nickname" onChange={e=>setName(e.target.value)}/></label>
          <p className="live-muted">{tr("Chủ phòng lưu báo cáo gồm biệt danh, lựa chọn và thời gian trả lời. Hãy dùng biệt danh không chứa thông tin riêng.")}</p>
          {!signedIn && <p>{tr("Khách cần dùng lại cùng trình duyệt và giữ cookie để tiếp tục bài.")}</p>}
          <Button disabled={busy||!name.trim()} onClick={()=>send({op:"join",name})}>{tr("Bắt đầu làm bài")}</Button>
        </section>:v.question?<section className="surface live-panel">
          <strong>{tr("Câu {0}",v.turn+1)} / {v.count}</strong>
          <progress aria-label={tr("Tiến độ")} max={v.count} value={v.turn}/>
          <div className="live-word" aria-live="polite"><h2 lang="ja" data-long={v.question.prompts[0].length>18}>{v.question.prompts[0]}</h2></div>
          <p className="live-muted">{tr("Đáp án đã chốt sẽ tự lưu và không thể đổi.")}</p>
          <Choices key={v.turn} q={v.question} disabled={busy} submit={choice=>send({op:"answer",turn:v.turn!,choice})}/>
        </section>:<section className="surface live-panel">
          <h2>{tr("Đã nộp")}</h2>
          <p>{tr("Đáp án và báo cáo chỉ mở khi hết hạn hoặc chủ phòng kết thúc bài.")}</p>
          <Button variant="outline" disabled={busy} onClick={()=>send({op:"read"})}>{tr("Làm mới")}</Button>
        </section>)}
    </>}
  </div>;
}
