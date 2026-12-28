import {useEffect,useState} from "react";
import {ArrowUpRight,Clock3,Library,Users} from "lucide-react";
import Link from "next/link";
import {useI18n} from "@/i18n/client";

type Room={pin:string;title:string;players:number;phase:"lobby"|"playing";count:number};
export function RoomSide({signedIn}:{signedIn:boolean}){
  const tr=useI18n();
  const [rooms,setRooms]=useState<Room[]>([]);
  useEffect(()=>{
    if(!signedIn)return;
    const controller=new AbortController();
    void fetch("/api/v1/live",{method:"POST",headers:{"Content-Type":"application/json"},signal:controller.signal,
      body:JSON.stringify({action:"rooms"})}).then(r=>r.json()).then(data=>{
        if(Array.isArray(data?.rooms))setRooms(data.rooms);
      }).catch(()=>{});
    return ()=>controller.abort();
  },[signedIn]);
  return <aside className="arena-side">
    <header className="arena-poster">
      <div className="arena-landscape" aria-hidden="true"/>
      <div><h1>{tr("Phòng quiz")}</h1>
        <p>{tr("Cùng thi từ vựng Nhật – Việt với tối đa 30 người. Mỗi câu đúng được 100 điểm.")}</p>
      </div>
    </header>
    {!!rooms.length&&<section className="arena-resume">
      <h2>{tr("Phòng đang mở")}</h2>
      {rooms.map(r=><a key={r.pin} href={"/phong?pin="+r.pin}>
        <div><strong>{r.title}</strong><small>{r.pin} · {tr(r.phase==="playing"?"Đang thi":"Trong sảnh")}</small></div>
        <Users size={17}/>{r.players}<ArrowUpRight size={18}/>
      </a>)}
    </section>}
    {signedIn&&<nav className="arena-quick">
      <Link href="/quiz/bao-cao"><Library size={18}/>{tr("Báo cáo trận")}</Link>
      <Link href="/quiz/luot-lam"><Clock3 size={18}/>{tr("Lượt làm của tôi")}</Link>
    </nav>}
  </aside>;
}
