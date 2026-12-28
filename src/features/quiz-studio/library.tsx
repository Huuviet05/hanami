"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Bookmark, Gamepad2, Search, SlidersHorizontal } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { buttonVariants } from "@/components/ui/button";
import { levels, states, errors, type Summary } from "./model";
import {Avatar} from "../live-quiz/mascot";
import {encode} from "../live-quiz/outfit";
import { Moderate } from "./moderate";

import {matchesQuiz} from "./discovery";
import "./shelf.css";
import {usePins} from "./use-pins";
export function Library({items,mode,signedIn,failed,admin}:{items:Summary[];mode:"public"|"mine"|"queue";signedIn:boolean;failed:boolean;admin:boolean}){
  const tr=useI18n();
  const [query,setQuery]=useState(""), [level,setLevel]=useState(""),[limit,setLimit]=useState(12);
  const [community,setCommunity]=useState(false);
  const [pinned,onlyPins]=useState(false);
  const [order,setOrder]=useState("");
  const {pins,toggle,failed:pinError}=usePins();
  const shown=items.filter(q=>(!level||q.level===level)&&(!community||q.revision>0)
    && (!pinned||pins.includes(q.revision===0?q.id:"quiz:"+q.id))&&matchesQuiz(q.level+" "+q.title,query));
  if(order)shown.sort((a,b)=>order==="short"?a.count-b.count:b.count-a.count);
  function reset(){
    setQuery("");setLevel("");setLimit(12);setCommunity(false);onlyPins(false);setOrder("");
  }
  return <section className="studio-stack">
    {mode==="public"?<header className="studio-horizon">
      <div className="studio-duo" aria-hidden="true">
        <Avatar value={encode({character:1,style:4,hat:4,glasses:0})}/>
        <Avatar value={encode({character:0,style:2,hat:1,glasses:2})}/>
      </div>
      <h1>{tr("Tìm bài theo cấp độ")}</h1>
      <p>{tr("Luyện một mình hoặc chọn một bộ câu để thi cùng bạn.")}</p>
    </header>:<h1>{tr(mode==="mine"?"Quiz của tôi":"Chờ duyệt")}</h1>}
    <div className="studio-search">
      <label className="studio-query"><Search size={18}/><input type="search" aria-label={tr("Tìm quiz")} placeholder={tr("Tìm quiz")}
        value={query} onChange={e=>{setQuery(e.target.value);setLimit(12);}}/></label>
      <div className="studio-levels">
        {["",...levels].map(l=><button key={l} aria-pressed={level===l} onClick={()=>{setLevel(l);setLimit(12);}}>{l||tr("Tất cả")}</button>)}
      </div>
    </div>
    <div className="studio-tools">
      {mode==="public"&&<>
        <button className="shelf-pins" aria-pressed={pinned} onClick={()=>{onlyPins(!pinned);setLimit(12);}}>
          <Bookmark size={17}/>{tr("Đã ghim")}
        </button>
        <label className="studio-check"><input type="checkbox" checked={community}
          onChange={e=>{setCommunity(e.target.checked);setLimit(12);}}/>{tr("Chỉ quiz cộng đồng đã duyệt")}</label>
      </>}
      <label className="shelf-sort"><SlidersHorizontal size={16}/><select aria-label={tr("Sắp xếp quiz")} value={order}
        onChange={e=>{setOrder(e.target.value);setLimit(12);}}>
        <option value="">{tr("Mặc định")}</option>
        <option value="short">{tr("Ít câu trước")}</option>
        <option value="long">{tr("Nhiều câu trước")}</option>
      </select></label>
      <strong role="status">{tr("{0} bộ câu hỏi",shown.length)}</strong>
    </div>
    {pinError&&<p role="alert">{tr("Không lưu được ghim. Kiểm tra bộ nhớ trình duyệt hoặc bỏ bớt ghim.")}</p>}
    {pinned&&<p className="studio-muted">{tr("Ghim được lưu trên trình duyệt này.")}</p>}
    {failed && <p role="alert">{tr(errors.unavailable)}</p>}
    {!shown.length && !failed && <div className="shelf-empty"><p>{tr(pinned&&!pins.length?"Ghim quiz công khai từ thư viện để chọn nhanh trên thiết bị này.":mode==="mine"&&!items.length?"Bạn chưa có quiz nào. Chọn Soạn quiz để bắt đầu.":"Không có quiz phù hợp.")}</p><button className="studio-link" onClick={reset}>{tr("Xóa bộ lọc")}</button></div>}
    <div>{shown.slice(0,limit).map(q=>{
      const standard=q.revision===0;
      const source=standard?q.id:(mode==="mine"?"draft:":"quiz:")+q.id;
      return <article className="studio-row" key={q.id}>
        <span className="studio-stamp" data-level={q.level}>{q.level}</span>
        <div><h2>{q.title}</h2><p>{tr(standard?"Giáo trình":q.state?states[q.state]:"Cộng đồng")} · {tr(standard?"Tối đa {0} câu":"{0} câu",q.count)}
          {q.published && q.state!=="approved" && " · "+tr("Bản trước đang công khai")}</p></div>
        {mode==="public"&&<button className="shelf-mark" aria-pressed={pins.includes(source)} title={tr("Ghim trên thiết bị này")}
          aria-label={tr("Ghim {0}",q.title)} onClick={()=>toggle(source)}><Bookmark size={20}/></button>}
        <div className="studio-actions">
          {mode==="queue" ? <Link className={buttonVariants()} href={"/quiz/soan?id="+q.id+"&review=1"}>{tr("Xem và duyệt")}</Link> : <>
            {mode==="mine" && <Link className="studio-link" href={"/quiz/soan?id="+q.id}>{tr("Chỉnh sửa")}</Link>}
            {admin && mode==="public" && !standard && <Moderate action="withdraw" id={q.id} revision={q.revision}/>}
            {signedIn && <Link className={buttonVariants({variant:"outline"})} href={"/phong?deck="+encodeURIComponent(source)}><Gamepad2/>{tr("Tạo phòng")}</Link>}
            {signedIn && <Link className="studio-link" href={"/phong?mode=self&deck="+source}>{tr("Giao bài")}</Link>}
            <Link className={buttonVariants({variant:"soft"})} href={standard?"/luyen-tap/bo-the?deck="+q.id:"/quiz/choi/"+q.id+(mode==="mine"?"?draft=1":"")}>{tr("Luyện một mình")}<ArrowRight/></Link>
          </>}
        </div>
      </article>;
    })}</div>
    {shown.length>limit && <button className="studio-link" onClick={()=>setLimit(limit+12)}>{tr("Xem thêm")}</button>}
  </section>;
}
