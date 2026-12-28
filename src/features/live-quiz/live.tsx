"use client";
import { useState } from "react";
import { Check, Copy, Crown, Lock, Trophy, Unlock, X } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/client";
import { errors, type View } from "./model";
import { Entry, type Options } from "./entry";
import { useRoom, type Controls } from "./use-room";
import Link from "next/link";
import { Results, TeamBoard, TeamTag } from "./results";
import { Play } from "./play";

export function Live(props:Options) {
  const tr=useI18n();
  const {view,busy,failure,send,remaining}=useRoom(props.initialPin);
  const [closing,setClosing]=useState(false);
  return <div className="live-wrap">
    {failure && <p role="alert" className="live-notice">{tr(errors[failure])}</p>}
    {!view ? <Entry {...props} busy={busy} send={send}/> : <>
      <div className="live-line">
        <strong>{view.title}</strong>
        {view.host && view.phase!=="finished" && <Button variant="ghost" onClick={()=>setClosing(true)}>{tr("Đóng phòng")}</Button>}
      </div>
      {view.phase==="waiting" ? <section className="surface live-panel text-center">
        <h1>{tr("Đang chờ chủ phòng duyệt")}</h1>
        <p className="live-muted">{tr("Giữ trang mở. Bạn sẽ tự vào sảnh khi được duyệt.")}</p>
        <Button variant="outline" disabled={busy} onClick={()=>send({action:"leave",pin:view.pin})}>{tr("Rời phòng")}</Button>
      </section> : view.phase==="lobby" ? <Lobby view={view} busy={busy} send={send}/> :
        view.phase==="closed" ? <section className="surface live-panel">
          <h1>{tr("Phòng đã đóng.")}</h1><a className={buttonVariants()} href="/phong">{tr("Phòng quiz")}</a>
        </section> : <>
          {view.phase!=="finished" && <Play view={view} remaining={remaining} busy={busy} send={send}/>}
          {(view.phase==="reveal" || view.phase==="finished") && <Board view={view}/>}
          {view.report && <Results data={view.report} host={view.host}/>}
          {view.reportId && <Link className="live-link" href={"/quiz/bao-cao/"+view.reportId}>{tr("Mở báo cáo đã lưu")}</Link>}
          {view.phase==="finished" && <a className={buttonVariants()} href="/phong">{tr("Chơi lượt mới")}</a>}
        </>}
      <Dialog open={closing} title={tr("Đóng phòng cho tất cả mọi người?")} onClose={()=>setClosing(false)}>
        <div className="live-line">
          <Button variant="outline" onClick={()=>setClosing(false)}>{tr("Hủy")}</Button>
          <Button disabled={busy} onClick={()=>{setClosing(false);send({action:"close",pin:view.pin});}}>{tr("Đóng phòng")}</Button>
        </div>
      </Dialog>
    </>}
  </div>;
}

function Lobby({view:v,busy,send}:Controls) {
  const tr=useI18n();
  const [copied,setCopied]=useState(false);
  const [manual,setManual]=useState("");
  const {pin,host}=v;
  async function share() {
    try { await navigator.clipboard.writeText(location.href); setCopied(true); }
    catch { setManual(location.href); }
  }
  return <>
    <section className="surface live-panel live-invite">
      <h1>{tr("Mã PIN")}</h1>
      {v.teams && <strong>{tr("Thi theo đội")}</strong>}
      <strong className="live-code">{pin.slice(0,4)} {pin.slice(4)}</strong>
      <p>{tr("{0} câu · {1} giây mỗi câu",v.count,v.seconds)} · {tr(v.bonus ? "Có thưởng tốc độ" : "Không thưởng tốc độ")}</p>
      <p className="live-muted">{tr("PIN vào sảnh có hiệu lực 20 phút từ lúc tạo.")}</p>
      <div className="live-line justify-center">
        <Button variant="outline" onClick={share}>{copied?<Check/>:<Copy/>}{tr(copied ? "Đã sao chép" : "Sao chép liên kết mời")}</Button>
        {host && <Button variant="outline" disabled={busy} onClick={()=>send({action:"lock",pin,locked:!v.locked})}>
          {v.locked?<Unlock/>:<Lock/>}{tr(v.locked ? "Mở sảnh" : "Khóa sảnh")}</Button>}
      </div>
      {manual && <input aria-label={tr("Liên kết mời")} value={manual} readOnly onFocus={e=>e.target.select()}/>}
    </section>
    <section className="surface live-panel">
      {!!v.queue.length && <div>
        <h2>{tr("Chờ duyệt")} · {v.queue.length}</h2>
        {v.queue.map(p=><div key={p.id} className="live-row">
          <strong>{p.name}</strong>
          <Button disabled={busy} onClick={()=>send({action:"member",pin,id:p.id,approve:true})}>{tr("Duyệt")}</Button>
          <Button variant="outline" aria-label={tr("Từ chối {0}",p.name)} disabled={busy} onClick={()=>send({action:"member",pin,id:p.id,approve:false})}><X/></Button>
        </div>)}
      </div>}
      <div>
        <h2>{tr("Trong sảnh")} · {v.players.length}/30</h2>
        {v.players.map((p,i)=><div className="live-row" key={p.id}>
          {i===0 && <Crown size={20} aria-label={tr("Chủ phòng")}/>}
          <strong>{p.name}{p.id===v.me && " · "+tr("Bạn")}</strong>
          {p.team && <TeamTag team={p.team}/>}
          {host && i>0 && <Button disabled={busy} variant="ghost" onClick={()=>send({action:"member",pin,id:p.id,approve:false})}>{tr("Mời ra")}</Button>}
        </div>)}
      </div>
      {host ? <Button disabled={busy || v.players.length<2 || !!v.queue.length} onClick={()=>send({action:"start",pin})}>
        {tr(v.players.length<2 ? "Chờ thêm người chơi" : v.queue.length ? "Duyệt danh sách trước khi chơi" : "Bắt đầu trận")}
      </Button> : <Button variant="outline" disabled={busy} onClick={()=>send({action:"leave",pin})}>{tr("Rời phòng")}</Button>}
    </section>
  </>;
}

function Board({view:v}:{view:View}) {
  const tr=useI18n();
  return <section className="surface live-panel">
    {v.teams && <TeamBoard scores={v.players}/>}
    <h2 className="flex items-center gap-2"><Trophy className="text-accent"/>{tr("Bảng điểm")}</h2>
    <div><div className="live-row live-muted"><strong>{tr("Người chơi")}</strong>
      <span>{tr("Số câu đúng")}</span><span>{tr("Điểm thi đua")}</span></div>
      {v.players.map(p=><div className="live-row live-rank" key={p.id} data-me={p.id===v.me}>
        <b>#{p.rank}</b><strong>{p.name}{p.team && <TeamTag team={p.team}/>}</strong><span>{p.right}/{v.turn+1}</span><b>{p.points}</b>
      </div>)}
    </div>
    <p className="live-muted">{tr("Điểm thi đua không thay đổi lịch ôn FSRS.")}</p>
  </section>;
}
