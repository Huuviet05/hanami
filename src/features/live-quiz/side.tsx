import {useEffect,useState} from "react";
import {ArrowUpRight,Clock3,Library,Users} from "lucide-react";
import Link from "next/link";
import {Wardrobe} from "./wardrobe";
import {RewardTrack} from "./rewards";
import type {Closet} from "./use-outfit";
import {Avatar} from "./mascot";
import {useI18n} from "@/i18n/client";

type Room={pin:string;title:string;players:number;phase:"lobby"|"playing";count:number};
export function RoomSide({signedIn,avatar,personal,closet,hosting,busy}:{busy:boolean;hosting:boolean;closet:Closet;signedIn:boolean;avatar:number;personal:boolean}){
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
      <div className="arena-landscape" aria-hidden="true">
        {personal&&<div className="festival-stage"><Avatar value={avatar}/></div>}
      </div>
      <div><h1>{tr("Phòng quiz")}</h1>
        <p>{tr("Chọn linh vật, rủ bạn thi tiếng Nhật. Tối đa 30 người mỗi phòng.")}</p>
      </div>
    </header>
    {!!rooms.length&&<section className="arena-resume">
      <h2>{tr("Phòng đang mở")}</h2>
      {rooms.map(r=><a key={r.pin} href={"/phong?pin="+r.pin}>
        <div><strong>{r.title}</strong><small>{r.pin} · {tr(r.phase==="playing"?"Đang thi":"Trong sảnh")}</small></div>
        <Users size={17}/>{r.players}<ArrowUpRight size={18}/>
      </a>)}
    </section>}
    {hosting&&<div className="host-identity surface"><Wardrobe value={avatar} closet={closet} disabled={busy}/></div>}
    {signedIn&&closet.progress&&<RewardTrack progress={closet.progress} avatar={avatar} closet={closet}/>}
    {signedIn&&<nav className="arena-quick">
      <Link href="/quiz/bao-cao"><Library size={18}/>{tr("Báo cáo trận")}</Link>
      <Link href="/quiz/luot-lam"><Clock3 size={18}/>{tr("Lượt làm của tôi")}</Link>
    </nav>}
  </aside>;
}
