import {useEffect,useState} from "react";
import {Eye,EyeOff,Check,Crown,Lock,Play,Search,Shuffle,Unlock,UserMinus,Users,X} from "lucide-react";
import {useI18n} from "@/i18n/client";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {Settings,RankSwitch} from "./settings";
import type {Closet} from "./use-outfit";
import {Wardrobe} from "./wardrobe";
import {Invite} from "./invite";
import {searchKey} from "../quiz-studio/discovery";
import {Avatar} from "./celebration";
import {TeamTag} from "./results";
import type {Controls} from "./use-room";

function Expiry({ms}:{ms:number}){
  const [left,setLeft]=useState(ms);
  useEffect(()=>{
    const at=performance.now();
    const tick=()=>setLeft(Math.max(0,ms-(performance.now()-at)));
    tick();
    const interval=setInterval(tick,1000);
    return ()=>clearInterval(interval);
  },[ms]);
  const seconds=Math.ceil(left/1000);
  return <time>{String(Math.floor(seconds/60)).padStart(2,"0")}:{String(seconds%60).padStart(2,"0")}</time>;
}
export function Lobby({view:v,busy,send,closet}:Controls & {closet:Closet}) {
  const tr=useI18n();
  const {pin,host}=v;
  const [concealed,conceal]=useState(false);
  const [query,search]=useState("");
  const [removing,remove]=useState("");
  const [swap,choose]=useState("");
  const mine=v.players.find(p=>p.id===v.me);
  const target=v.players.find(p=>p.id===removing);
  const picked=v.players.find(p=>p.id===swap);
  const match=(p:{name:string})=>searchKey(p.name).includes(searchKey(query));
  const pending=v.queue.filter(match);
  return <div className="arena-lobby">
    <div className="arena-ticket">
      {host&&concealed?<section className="surface ticket-hidden">
        <Avatar value={mine?.avatar}/>
        <h1>{tr("Đã che PIN và mã QR trên màn hình này")}</h1>
        <p className="live-muted">{tr("{0} câu · {1} giây mỗi câu",v.count,v.seconds)}</p>
        <p className="live-muted">{tr(v.locked?"Sảnh đang khóa":"Sảnh vẫn mở cho người có mã mời.")}</p>
      </section>:<Invite path={"/phong?pin="+pin}>
        <h1>{tr("Mã PIN")}</h1>
        <strong className="live-code">{pin.slice(0,4)} {pin.slice(4)}</strong>
        <p>{tr("{0} câu · {1} giây mỗi câu",v.count,v.seconds)}</p>
        <p>{tr(v.bonus?"Có thưởng tốc độ":"Không thưởng tốc độ")}</p>
        {v.bonus&&v.grace&&<p className="ticket-points">{tr("120 điểm trong 5 giây đầu")}</p>}
        {v.hideRanks&&<p>{tr("Xếp hạng khi kết thúc trận")}</p>}
        {v.teams&&<strong>{tr("Thi theo đội")}</strong>}
        {v.joinUntil&&<p className="live-muted">{tr("PIN còn hiệu lực")} <Expiry ms={v.joinUntil-v.now}/></p>}
      </Invite>}
      {host&&<Button variant="ghost" className="conceal-pin" onClick={()=>conceal(!concealed)}>
        {concealed?<Eye/>:<EyeOff/>}{tr(concealed?"Hiện PIN và QR":"Che PIN và QR")}</Button>}
    </div>
    <section className="surface live-panel arena-roster">
      <div className="live-line">
        <h2><Users size={21}/>{tr("Trong sảnh")} · {v.players.length}/30</h2>
        {host&&<Button variant="outline" disabled={busy} onClick={()=>send({action:"lock",pin,locked:!v.locked})}>
          {v.locked?<Unlock/>:<Lock/>}{tr(v.locked?"Mở sảnh":"Khóa sảnh")}</Button>}
      </div>
      <div className="arena-actions host-lobby">
        {mine&&<Wardrobe compact closet={closet} disabled={busy} value={mine.avatar??0} onChange={avatar=>send({action:"dress",pin,avatar})}/>}
        {host&&<><Settings view={v} send={send} busy={busy}/><RankSwitch view={v} send={send} busy={busy}/></>}
      </div>
      {host&&(!!query||v.players.length+v.queue.length>=5)&&<label className="arena-search"><Search size={18}/>
        <input type="search" value={query} aria-label={tr("Tìm người chơi")} placeholder={tr("Tìm người chơi")} onChange={e=>search(e.target.value)}/></label>}
      {!!v.queue.length&&<div className="arena-queue">
        <div className="live-line"><strong role="status">{tr("Chờ duyệt")} · {v.queue.length}</strong>
          {pending.length>1&&<Button variant="outline" disabled={busy} onClick={()=>send({action:"admit",ids:pending.map(p=>p.id),pin})}>
            <Check/>{tr("Duyệt {0} người",pending.length)}</Button>}</div>
        <div className="arena-scroll">
          {pending.map(p=><div key={p.id} className="live-row">
            <Avatar value={p.avatar}/><strong>{p.name}</strong>
            <Button disabled={busy} onClick={()=>send({action:"member",pin,id:p.id,approve:true})}>{tr("Duyệt")}</Button>
            <Button variant="outline" size="icon" aria-label={tr("Từ chối {0}",p.name)} disabled={busy}
              onClick={()=>send({action:"member",pin,id:p.id,approve:false})}><X/></Button>
          </div>)}
        </div>
      </div>}
      {host&&v.teams&&v.players.length>1&&<p className="live-muted">{picked?
        tr("Chọn người ở đội còn lại để đổi với {0}.",picked.name):tr("Chọn hai người khác đội để đổi chỗ.")}</p>}
      <div className="arena-scroll">
        {v.players.map((p,i)=>host&&query&&!match(p)?null:<div className="live-row" key={p.id}>
          <Avatar value={p.avatar}/>
          <strong>{i===0&&<Crown size={16} aria-label={tr("Chủ phòng")}/>}{p.name}{p.id===v.me&&" · "+tr("Bạn")}
            {p.team&&<TeamTag team={p.team}/>}</strong>
          {host&&v.teams&&v.players.length>1&&<Button variant="ghost" size="icon" aria-label={tr("Đổi đội cho {0}",p.name)}
            disabled={busy} aria-pressed={p.id===swap} onClick={()=>{
              if(!picked||picked.team===p.team)choose(picked?.id===p.id?"":p.id);
              else{send({action:"swap",pin,a:picked.id,b:p.id});choose("");}
            }}><Shuffle/></Button>}
          {host&&i>0&&<Button variant="ghost" size="icon" disabled={busy} aria-label={tr("Mời {0} ra",p.name)}
            onClick={()=>remove(p.id)}><UserMinus/></Button>}
        </div>)}
        {!pending.length&&!v.players.some(match)&&<p>{tr("Không tìm thấy người chơi.")}</p>}
      </div>
      {host?<Button disabled={busy||closet.status==="saving"||v.players.length<2||!!v.queue.length} onClick={()=>send({action:"start",pin})}>
        <Play/>{tr(v.players.length<2?"Chờ thêm người chơi":v.queue.length?"Duyệt danh sách trước khi chơi":"Bắt đầu trận")}
      </Button>:<Button variant="outline" disabled={busy} onClick={()=>send({action:"leave",pin})}>{tr("Rời phòng")}</Button>}
      <Dialog open={!!target} title={tr("Mời {0} ra khỏi phòng?",target?.name??"")} onClose={()=>remove("")}>
        <div className="live-line"><Button variant="outline" onClick={()=>remove("")}>{tr("Hủy")}</Button>
          <Button disabled={busy} onClick={()=>{send({action:"member",pin,id:removing,approve:false});remove("");}}>{tr("Mời ra")}</Button></div>
      </Dialog>
    </section>
  </div>;
}
