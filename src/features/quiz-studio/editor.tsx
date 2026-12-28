"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Copy, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { clean, errors, levels, MAX_QUESTIONS, quiz, states, type Document, type Question, type Quiz } from "./model";
import { includesOption, toggleChoice } from "./choices";
import { saveQuiz } from "./actions";
import { Moderate } from "./moderate";
import { ImportDialog } from "./import/import-dialog";
import { QuestionIndex } from "./question-index";
import "./import/import.css";

const blank=():Question=>({prompt:"",correct:0,options:["","","",""],explanation:""});
export function Editor({doc,id,review=false}:{doc?:Document;id?:string;review?:boolean}){
  const tr=useI18n(),router=useRouter();
  const [title,setTitle]=useState(doc?.body.title??"");
  const [level,setLevel]=useState<Quiz["level"]>(doc?.body.level??"N5");
  const [items,setItems]=useState(doc?.body.questions??[blank()]);
  const [at,setAt]=useState(0);
  const [rights,setRights]=useState(!!doc?.body.rights);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const readOnly=review || (!!doc && !doc.mine);
  const current=items[at];
  const existing=items.length===1 && !current.kind && !current.prompt && !current.explanation &&
    !current.options.some(Boolean) && current.correct===0 ? [] : items;
  function append(imported:Question[]){
    if(readOnly||busy||!imported.length||existing.length+imported.length>MAX_QUESTIONS)return;
    setItems([...existing,...imported]);
    setAt(existing.length);
    setRights(false);
    setError("");
  }
  const body={title,level,questions:items,rights};
  const dirty=!doc || JSON.stringify([title,level,items,rights])!==JSON.stringify([doc.body.title,doc.body.level,doc.body.questions,doc.body.rights]);
  function patch(change:Partial<Question>){
    setItems(items.map((q,i)=>i===at?{...q,...change}:q));
    setError("");
  }
  function insert(value:Question){
    setItems([...items,value]);
    setAt(items.length);
    setError("");
  }
  function move(to:number){
    const list=items.slice();
    [list[at],list[to]]=[list[to],list[at]];
    setItems(list);setAt(to);
  }
  async function save(){
    if(busy || readOnly) return;
    const parsed=quiz.safeParse(body);
    if(!parsed.success){
      const index=parsed.error.issues[0]?.path[1];
      if(typeof index==="number") setAt(index);
      else if(rights && title.trim()){
        const seen=new Set<string>();
        for(const [i,q] of items.entries()){
          const key=clean(q.prompt);
          if(seen.has(key)){setAt(i);return setError("Câu hỏi trùng với câu trước đó.");}
          seen.add(key);
        }
      }
      return setError(!rights?"Hãy xác nhận quyền sử dụng nội dung.":!title.trim()?"Hãy đặt tên quiz.":errors.invalid);
    }
    setBusy(true);
    try{
      const result=await saveQuiz({action:"save",body:parsed.data,...(doc?{id,revision:doc.revision}:{})});
      if(result.error) return setError(result.error);
      router.replace("/quiz/soan?id="+result.id);
      router.refresh();
    }catch{setError(errors.unavailable);}
    finally{setBusy(false);}
  }
  return <div className="studio-stack">
    <div className="studio-head"><h1>{tr(readOnly?"Xem và duyệt":id?"Chỉnh sửa quiz":"Soạn quiz")}</h1>
      {doc?.state && <p>{tr(states[doc.state])} · {tr("Phiên bản {0}",doc.revision)}</p>}
    </div>
    <fieldset className="studio-meta" disabled={busy||readOnly}>
      <label>{tr("Tên quiz")}<input maxLength={80} value={title} placeholder={tr("Ví dụ · Một ngày ở Kyoto")} onChange={e=>setTitle(e.target.value)}/></label>
      <label>{tr("Cấp độ")}<select value={level} onChange={e=>setLevel(e.target.value as Quiz["level"])}>
        {levels.map(l=><option key={l}>{l}</option>)}</select></label>
    </fieldset>
    {!readOnly && <div className="studio-head">
      <p className="studio-muted">{tr("{0} / {1} câu",existing.length,MAX_QUESTIONS)} · Excel, CSV, JSON</p>
      <ImportDialog existing={existing} onAdd={append} disabled={busy}/>
    </div>}
    <div className="studio-editor">
      <QuestionIndex items={items} at={at} go={setAt} busy={busy} add={readOnly?undefined:()=>insert(blank())}/>
      <fieldset className="surface studio-form" disabled={busy||readOnly}>
        <div className="studio-head">
          <strong>{tr("Câu {0}",at+1)} / {items.length}</strong>
          {!readOnly && <div className="studio-actions">
            <Button variant="ghost" aria-label={tr("Đưa lên")} disabled={!at} onClick={()=>move(at-1)}><ArrowUp/></Button>
            <Button variant="ghost" aria-label={tr("Đưa xuống")} disabled={at===items.length-1} onClick={()=>move(at+1)}><ArrowDown/></Button>
            <Button variant="ghost" aria-label={tr("Nhân đôi câu")} disabled={items.length>=MAX_QUESTIONS} onClick={()=>insert(structuredClone(current))}><Copy/></Button>
            <Button variant="ghost" aria-label={tr("Xóa câu")} disabled={items.length===1} onClick={()=>{
              setItems(items.filter((_,i)=>i!==at)); setAt(Math.max(0,at-1));
            }}><Trash2/></Button>
          </div>}
        </div>
        <label>{tr("Dạng câu hỏi")}<select value={current.kind??"single"} onChange={e=>{
          const kind=e.target.value as Question["kind"];
          const options=kind==="boolean"?["Đúng","Sai"]:current.kind==="boolean"?blank().options:current.options;
          patch({kind,options,correct:kind==="multi"?-1:0});
        }}>
          <option value="single">{tr("Chọn một")}</option>
          <option value="multi">{tr("Chọn nhiều")}</option>
          <option value="boolean">{tr("Đúng hoặc sai")}</option>
        </select></label>
        <label>{tr("Câu hỏi tiếng Nhật")}<textarea value={current.prompt} lang="ja" rows={2} maxLength={200}
          onChange={e=>patch({prompt:e.target.value})}/></label>
        <p>{tr(current.kind==="multi"?"Đánh dấu hai hoặc ba đáp án đúng.":current.kind==="boolean"?"Đánh dấu nhận định đúng hay sai.":"Nhập bốn lựa chọn và đánh dấu một đáp án đúng.")}</p>
        {current.options.map((opt,i)=>{
          const letter=String.fromCharCode(65+i);
          return <div className="studio-choice" data-active={includesOption(current,current.correct,i)} key={i}>
            <label><input type={current.kind==="multi"?"checkbox":"radio"} name="correct" checked={includesOption(current,current.correct,i)} aria-label={tr("Đáp án đúng {0}",letter)}
              onChange={()=>patch({correct:toggleChoice(current,current.correct,i)})}/>{letter}</label>
            {current.kind==="boolean"?<span>{tr(opt)}</span>:<input lang="vi" maxLength={100} aria-label={tr("Lựa chọn {0}",letter)} value={opt}
              onChange={e=>patch({options:current.options.map((old,j)=>i===j?e.target.value:old)})}/>}
          </div>;
        })}
        <label>{tr("Lời giải")}<textarea lang="vi" rows={2} maxLength={350} value={current.explanation} onChange={e=>patch({explanation:e.target.value})}/></label>
      </fieldset>
    </div>
    <label className="studio-check"><input type="checkbox" disabled={readOnly||busy} checked={rights} onChange={e=>setRights(e.target.checked)}/>
      {tr("Tôi tự biên soạn và có quyền chia sẻ toàn bộ nội dung này.")}</label>
    {error && <p role="alert">{tr(error)}</p>}
    {!readOnly && <p className="studio-muted">{tr(dirty?"Chưa lưu thay đổi. Lưu trước khi rời trang hoặc gửi duyệt.":"Đã lưu. Bạn có thể luyện thử hoặc tạo phòng riêng.")}</p>}
    {doc?.published && doc.state!=="approved" && <p>{tr("Bản trước đang công khai")}</p>}
    <div className="studio-actions">
      {!readOnly && <Button disabled={busy||!dirty} onClick={save}><Save/>{tr("Lưu quiz")}</Button>}
      {!dirty && doc && id && <>
        {readOnly ? <>
          <Moderate action="return" id={id} revision={doc.revision}/>
          <Moderate action="approve" id={id} revision={doc.revision}/>
        </> : <>
          {/* Start practice in a fresh document, without the editor's serialized answer keys. */}
          <a className="studio-link" href={"/quiz/choi/"+id+"?draft=1"}>{tr("Luyện thử")}</a>
          <Link className="studio-link" href={"/phong?deck=draft:"+id}>{tr("Tạo phòng")}</Link>
          {(doc.state==="draft"||doc.state==="returned") && <Moderate action="submit" id={id} revision={doc.revision}/>}
          {doc.published && <Moderate action="withdraw" id={id} revision={doc.revision}/>}
        </>}
      </>}
    </div>
  </div>;
}
