import Link from "next/link";
import { useRouter } from "next/navigation";
import { assign } from "../assignments/actions";
import { problems, type duration } from "../assignments/model";
import type { z } from "zod";
import {RoomSide} from "./side";
import type {Closet} from "./use-outfit";
import {Wardrobe} from "./wardrobe";
import {durations} from "./timing";
import { useState } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Source } from "../deck-quiz/model";
import type { Controls } from "./use-room";

import type {Progress} from "./reward-model";
export type SavedLook={avatar:number;revision:number;progress?:Progress};
export type Options = {account?:string;initialLook?:SavedLook;units: Source[]; signedIn: boolean; source: string; selfPaced:boolean; initialPin: string};
export function Entry({units,signedIn,source,initialPin,selfPaced,send,busy,closet}:Options & {closet:Closet} & Omit<Controls,"view">) {
  const tr=useI18n();
  const [create,setCreate]=useState(signedIn && !initialPin);
  const [name,setName]=useState("");
  const [pin,setPin]=useState(initialPin);
  const [deck,setDeck]=useState(source);
  const capacity=units.find(s=>s.id===deck)!.choices;
  const [teams,setTeams]=useState(false);
  const custom=deck.includes(":");
  const [count,setCount]=useState(custom ? capacity : Math.min(5,capacity));
  const router=useRouter();
  const [self,setSelf]=useState(selfPaced);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState("");
  const avatar=closet.avatar;
  const [hours,setHours]=useState<z.infer<typeof duration>>(24);
  const homework=create && self;
  const maximum=capacity;
  const total=homework && custom ? capacity : Math.min(maximum,count);
  async function createAssignment(){
    if(pending)return;
    setPending(true);
    setError("");
    try{
      const result=await assign({source:deck,count:total,hours});
      if(!("error" in result)){router.push("/phong/bai/"+result.id);return;}
      setError(problems[result.error]);
    }catch{setError(problems.unavailable);}
    setPending(false);
  }
  const [seconds,setSeconds]=useState<10|20|30|60>(20);
  const [bonus,setBonus]=useState(true);
  return <div className="arena-entry">
    <RoomSide closet={closet} signedIn={signedIn} avatar={avatar} personal={!homework}/>
    <div className="arena-entry-form">
    <form className="surface live-panel" onKeyDown={event=>{if(event.nativeEvent.isComposing&&event.key==="Enter")event.preventDefault();}} onSubmit={e=>{
      e.preventDefault();
      if (busy||pending||(!homework&&closet.status==="saving"))return;
      if(homework && signedIn)void createAssignment();
      else if (create && signedIn) send({action:"create",source:deck,name,count:total,seconds,bonus,teams,avatar});
      else if (!create) send({action:"join",pin,name,avatar});
    }}>
      <div className="live-tabs">
        <button type="button" disabled={pending||busy} aria-pressed={!create} onClick={()=>setCreate(false)}><Users size={18}/>{tr("Vào phòng")}</button>
        <button type="button" disabled={pending||busy} aria-pressed={create} onClick={()=>setCreate(true)}><Plus size={18}/>{tr("Tạo phòng")}</button>
      </div>
      {create && !signedIn ? <Link className={buttonVariants()} href="/dang-nhap">{tr("Hãy đăng nhập để tạo phòng.")}</Link>
      : <fieldset disabled={busy||pending} className="live-fields">
        {!create && <label>{tr("Mã PIN")}<input autoComplete="off" className="live-pin" required placeholder="0000 0000"
          inputMode="numeric" pattern="[0-9]{8}" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,8))}/></label>}
        {create && <label>{tr("Cách chơi")}<select value={self?"self":"live"} onChange={e=>setSelf(e.target.value==="self")}>
          <option value="live">{tr("Trực tiếp bằng PIN")}</option>
          <option value="self">{tr("Giao bài tự làm")}</option>
        </select></label>}
        {homework?<p className="live-muted">{tr("Chia sẻ liên kết để mỗi người tự làm trước hạn. Bạn có thể thoát sau khi giao bài.")}</p>:<>
        <label>{tr("Tên hiển thị")}<input required maxLength={20} autoComplete="nickname" placeholder={tr("Biệt danh trong phòng")}
          value={name} onChange={e=>setName(e.target.value)}/></label>
        <Wardrobe value={avatar} closet={closet}/></>}
        {create && <>
          <label>{tr("Chọn quiz")}<select value={deck} onChange={e=>{
            const next=units.find(s=>s.id===e.target.value)!;
            setDeck(next.id);
            setCount(n=>next.id.includes(":")?next.choices:Math.min(n,next.choices));
          }}>
            {units.map(u=><option key={u.id} value={u.id}>{u.id.startsWith("draft:") ? tr("Quiz của tôi")+" · " : ""}{u.group} · {u.name}</option>)}
          </select></label>
          <div className="live-split">
            <label>{tr("Số câu")}<select value={total} onChange={e=>setCount(Number(e.target.value) as typeof count)}>
              {(homework && custom ? [total] : Array.from({length:maximum},(_,i)=>i+1)).map(n=><option key={n}>{n}</option>)}
            </select></label>
            {homework?<label>{tr("Thời hạn")}<select value={hours} onChange={e=>setHours(Number(e.target.value) as typeof hours)}>
              <option value="1">{tr("1 giờ")}</option>
              <option value="24">{tr("24 giờ")}</option>
              <option value="168">{tr("7 ngày")}</option>
            </select></label>:<label>{tr("Giây mỗi câu")}<select value={seconds} onChange={e=>setSeconds(Number(e.target.value) as typeof seconds)}>
              {durations.map(n=><option key={n}>{n}</option>)}
            </select></label>}
          </div>
          {!(homework && custom) && <div className="live-line live-quantity">
            <span className="live-muted">{tr("Tối đa {0} câu",maximum)}</span>
            <Button type="button" variant="ghost" disabled={total===maximum} onClick={()=>setCount(maximum)}>{tr("Chọn tất cả")}</Button>
          </div>}
          {!homework && <><div>
            <label className="live-check"><input type="checkbox" checked={teams} onChange={e=>setTeams(e.target.checked)}/>
              {tr("Thi theo đội")}</label>
            {teams && <p className="live-muted">{tr("Tự chia hai đội cân bằng. Điểm đội là trung bình của các thành viên khi bắt đầu.")}</p>}
          </div>
          <label className="live-check"><input type="checkbox" checked={bonus} onChange={e=>setBonus(e.target.checked)}/>
            {tr("Thưởng tốc độ tối đa 20 điểm mỗi câu")}</label>
          <p className="live-muted rule-hint">{tr(bonus?"5 giây đầu được 120 điểm. Sau đó, điểm cho câu đúng giảm dần về 100.":"Mỗi câu đúng được 100 điểm, không tính tốc độ.")}</p></>}
        </>}
        <p className="live-muted">{tr("Chủ phòng lưu báo cáo gồm biệt danh, lựa chọn và thời gian trả lời. Hãy dùng biệt danh không chứa thông tin riêng.")}</p>
        {error && homework && <p role="alert">{tr(error)}</p>}
        <Button type="submit" disabled={busy || pending || (!homework && (closet.status==="saving"||closet.status==="expired"||!name.trim())) || (!create && pin.length!==8)}>
          {tr(homework ? "Tạo liên kết giao bài" : create ? "Tạo PIN" : "Xin vào phòng")}<ArrowRight/></Button>
      </fieldset>}
    </form>
    <div className="live-line"><Link className="live-link" href="/quiz">{tr("Thư viện quiz")}</Link>
    {signedIn && <Link className="live-link" href="/quiz/bai-giao">{tr("Bài đã giao")}</Link>}
    <Link className="live-link" href={custom ? "/quiz/choi/"+deck.split(":")[1]+(deck.startsWith("draft:")?"?draft=1":"") : "/luyen-tap/bo-the?deck="+deck}>{tr("Luyện một mình")} <ArrowRight size={17}/></Link></div>
    </div>
  </div>;
}
