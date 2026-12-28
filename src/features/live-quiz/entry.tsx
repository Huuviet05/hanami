import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Gamepad2, Plus, Users } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Source } from "../deck-quiz/model";
import type { Controls } from "./use-room";

export type Options = {units: Source[]; signedIn: boolean; source: string; initialPin: string};
export function Entry({units,signedIn,source,initialPin,send,busy}:Options & Omit<Controls,"view">) {
  const tr=useI18n();
  const [create,setCreate]=useState(signedIn && !initialPin);
  const [name,setName]=useState("");
  const [pin,setPin]=useState(initialPin);
  const [deck,setDeck]=useState(source);
  const capacity=units.find(s=>s.id===deck)!.choices;
  const [count,setCount]=useState<3|5|10>(5);
  const total=capacity>=count ? count : capacity>=5 ? 5 : 3;
  const [seconds,setSeconds]=useState<10|20|30|60>(20);
  const [bonus,setBonus]=useState(false);
  return <>
    <header className="live-intro"><Gamepad2 size={36}/><h1>{tr("Phòng quiz")}</h1></header>
    <p className="live-muted">{tr("Cùng thi từ vựng Nhật – Việt với tối đa 30 người. Mỗi câu đúng được 100 điểm.")}</p>
    <form className="surface live-panel" onSubmit={e=>{
      e.preventDefault();
      if (create && signedIn) send({action:"create",source:deck,name,count:total,seconds,bonus});
      else if (!create) send({action:"join",pin,name});
    }}>
      <div className="live-tabs">
        <button type="button" aria-pressed={!create} onClick={()=>setCreate(false)}><Users size={18}/>{tr("Vào phòng")}</button>
        <button type="button" aria-pressed={create} onClick={()=>setCreate(true)}><Plus size={18}/>{tr("Tạo phòng")}</button>
      </div>
      {create && !signedIn ? <Link className={buttonVariants()} href="/dang-nhap">{tr("Hãy đăng nhập để tạo phòng.")}</Link>
      : <fieldset disabled={busy} className="live-fields">
        {!create && <label>{tr("Mã PIN")}<input autoComplete="off" className="live-pin" required placeholder="0000 0000"
          inputMode="numeric" pattern="[0-9]{8}" value={pin} onChange={e=>setPin(e.target.value.replace(/\D/g,"").slice(0,8))}/></label>}
        <label>{tr("Tên hiển thị")}<input required maxLength={20} autoComplete="nickname" placeholder={tr("Biệt danh trong phòng")}
          value={name} onChange={e=>setName(e.target.value)}/></label>
        {create && <>
          <label>{tr("Bộ từ công khai")}<select value={deck} onChange={e=>setDeck(e.target.value)}>
            {units.map(u=><option key={u.id} value={u.id}>{u.group} · {u.name}</option>)}
          </select></label>
          <div className="live-split">
            <label>{tr("Số câu")}<select value={total} onChange={e=>setCount(Number(e.target.value) as typeof count)}>
              {[3,5,10].filter(n=>n<=capacity).map(n=><option key={n}>{n}</option>)}
            </select></label>
            <label>{tr("Giây mỗi câu")}<select value={seconds} onChange={e=>setSeconds(Number(e.target.value) as typeof seconds)}>
              {[10,20,30,60].map(n=><option key={n}>{n}</option>)}
            </select></label>
          </div>
          <label className="live-check"><input type="checkbox" checked={bonus} onChange={e=>setBonus(e.target.checked)}/>
            {tr("Thưởng tốc độ tối đa 20 điểm mỗi câu")}</label>
        </>}
        <Button type="submit" disabled={busy || !name.trim() || (!create && pin.length!==8)}>
          {tr(create ? "Tạo PIN" : "Xin vào phòng")}<ArrowRight/></Button>
      </fieldset>}
    </form>
    <Link className="live-link" href={"/luyen-tap/bo-the?deck="+deck}>{tr("Luyện một mình")} <ArrowRight size={17}/></Link>
  </>;
}
