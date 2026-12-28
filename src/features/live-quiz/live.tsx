"use client";
import { useState,useRef,useEffect } from "react";
import { Keyboard,LogOut,Maximize2,Minimize2,RefreshCw,Trophy } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/client";
import { errors, type View } from "./model";
import { Entry, type Options } from "./entry";
import {useOutfit} from "./use-outfit";
import { useRoom } from "./use-room";
import {Lobby} from "./lobby";
import {Review} from "./review";
import {Finish} from "./finish";
import { Results, TeamBoard, TeamTag } from "./results";
import { Avatar,Podium } from "./celebration";
import "./arena.css";
import "./festival.css";
import "./reactions.css";
import {Pace,AutoNext} from "./pace";
import "./round.css";
import { Play } from "./play";

export function Live(props:Options) {
  const tr=useI18n();
  const {view,busy,failure,send,remaining,disconnected}=useRoom(props.initialPin);
  const [delay,configure]=useState({pin:"",seconds:0});
  const [keys,toggleKeys]=useState(false);
  const pace=delay.pin===view?.pin?delay.seconds:0;
  const [closing,setClosing]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  const [wide,expand]=useState(false);
  const correcting=view?.phase==="finished"&&view.review!==undefined&&!!view.report;
  const screen=view?.phase;
  const closet=useOutfit(props.account,props.initialLook,!view||screen==="lobby");
  const turn=view?.turn;
  useEffect(()=>{
    if(!screen||screen==="reveal")return;
    if(wide)stage.current?.scrollTo({top:0,behavior:"instant"});
    else window.scrollTo({top:0,behavior:"instant"});
  },[screen,turn,correcting,wide]);
  useEffect(()=>{
    if(!wide)return;
    const exit=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!e.defaultPrevented&&!document.querySelector('[role="dialog"]'))expand(false);};
    window.addEventListener("keydown",exit);
    return ()=>window.removeEventListener("keydown",exit);
  },[wide]);
  return <div className="live-wrap arena" data-wide={wide&&!!view} ref={stage}>
    {disconnected&&view?<div className="live-notice room-reconnect">
      <p role="alert">{tr("Mất kết nối. Đang kiểm tra lại trạng thái trên máy chủ.")}</p>
      <Button variant="outline" disabled={busy} onClick={()=>send({action:"read",pin:view.pin})}><RefreshCw/>{tr("Kết nối lại")}</Button>
    </div>:failure&&<p role="alert" className="live-notice">{tr(failure==="unavailable"&&!view?"Chưa kết nối được. Hãy thử lại.":errors[failure])}</p>}
    {!view ? <Entry {...props} closet={closet} busy={busy} send={send}/> : <>
      <div className="live-line arena-top" data-phase={view.phase}>
        <strong>{view.title}</strong>
        <div className="arena-actions">
          {view.host&&["lobby","playing","reveal"].includes(view.phase)&&view.count>1&&view.turn+1<view.count&&
            <Pace seconds={pace} change={seconds=>configure({pin:view.pin,seconds})}/>}
          {view.phase==="playing"&&<Button variant="outline" aria-pressed={keys} title={tr("Phím trả lời 1–4 hoặc A–D")}
            aria-label={tr("Phím trả lời 1–4 hoặc A–D")} onClick={()=>toggleKeys(!keys)}><Keyboard/><kbd>1–4</kbd></Button>}
          {(view.host||view.phase==="playing"||view.phase==="reveal"||wide)&&<Button variant="ghost" size="icon" aria-label={tr(wide?"Thu nhỏ":"Mở rộng màn hình")}
            onClick={()=>expand(!wide)}>{wide?<Minimize2/>:<Maximize2/>}</Button>}
          {view.host&&view.phase!=="finished"&&view.phase!=="closed"&&<Button className="room-close" aria-label={tr("Đóng phòng")} variant="ghost" onClick={()=>setClosing(true)}><LogOut/><span>{tr("Đóng phòng")}</span></Button>}
        </div>
      </div>
      {view.phase==="waiting" ? <section className="surface live-panel text-center">
        <h1>{tr("Đang chờ chủ phòng duyệt")}</h1>
        <p className="live-muted">{tr("Giữ trang mở. Bạn sẽ tự vào sảnh khi được duyệt.")}</p>
        <Button variant="outline" disabled={busy} onClick={()=>send({action:"leave",pin:view.pin})}>{tr("Rời phòng")}</Button>
      </section> : view.phase==="lobby" ? <Lobby view={view} closet={closet} busy={busy} send={send}/> :
        view.phase==="closed" ? <section className="surface live-panel">
          <h1>{tr("Phòng đã đóng.")}</h1><a className={buttonVariants()} href="/phong">{tr("Phòng quiz")}</a>
        </section> : correcting?<Review view={view} busy={busy} send={send}/>:<>
          {view.host&&view.phase==="reveal"&&pace>0&&view.turn+1<view.count&&!busy&&!failure&&!disconnected&&!closing&&
            <AutoNext key={view.turn+":"+pace} seconds={pace} view={view} send={send} stop={()=>configure({pin:view.pin,seconds:0})}/>}
          {view.phase!=="finished" && <Play keys={keys&&!closing} key={view.turn} view={view} remaining={remaining} busy={busy||disconnected} send={send}/>}
          {view.phase==="finished" && <Podium players={view.players} me={view.me} teams={view.teams}/>}
          {view.report&&<Finish view={view} send={send} busy={busy} signedIn={props.signedIn}/>}
          {((view.phase==="reveal"&&!view.hideRanks) || view.phase==="finished") && <Board view={view}/>}
          {view.report && <Results data={view.report} host={view.host} onReview={view.host&&view.match?
            index=>send({action:"review",match:view.match!,index,pin:view.pin}):undefined}/>}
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

function Board({view:v}:{view:View}) {
  const tr=useI18n();
  return <section className="surface live-panel">
    {v.teams && <TeamBoard scores={v.players}/>}
    <h2 className="flex items-center gap-2"><Trophy className="text-accent"/>{tr("Bảng điểm")}</h2>
    <div><div className="live-row live-muted"><strong>{tr("Người chơi")}</strong>
      <span>{tr("Số câu đúng")}</span><span>{tr("Điểm thi đua")}</span></div>
      {v.players.map(p=><div className="live-row live-rank" key={p.id} data-me={p.id===v.me}>
        <b>#{p.rank}</b><Avatar value={p.avatar}/><strong>{p.name}{p.team && <TeamTag team={p.team}/>}</strong><span>{p.right}/{v.turn+1}</span><b>{p.points}</b>
      </div>)}
    </div>
    <p className="live-muted">{tr("Điểm thi đua không thay đổi lịch ôn FSRS.")}</p>
  </section>;
}
