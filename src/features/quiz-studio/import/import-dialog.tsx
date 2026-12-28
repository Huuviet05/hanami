"use client";
import {useRef,useState} from "react";
import {Check,Download,FileUp,TriangleAlert} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Dialog} from "@/components/ui/dialog";
import {useI18n} from "@/i18n/client";
import {labelsFor} from "../choices";
import {MAX_QUESTIONS,type Question} from "../model";
import {FileIssue,messages,type Extension,type ParsedRow} from "./rows";

type Props={existing:Question[];onAdd:(items:Question[])=>void;disabled:boolean};
export function ImportDialog({existing,onAdd,disabled}:Props){
  const tr=useI18n();
  const [open,setOpen]=useState(false);
  const [fileName,setName]=useState("");
  const [error,setError]=useState("");
  const [pending,setPending]=useState(false);
  const [rows,setRows]=useState<ParsedRow[]>([]);
  const [errorsOnly,setErrorsOnly]=useState(false);
  const serial=useRef(0);
  const good=rows.flatMap(row=>"question" in row?[row.question]:[]);
  const bad=rows.length-good.length;
  function reset(){
    serial.current++;
    setOpen(false);setPending(false);setRows([]);setError("");setName("");setErrorsOnly(false);
  }
  async function read(file:File){
    const token=++serial.current;
    setPending(true);setName(file.name);setError("");setRows([]);setErrorsOnly(false);
    try{
      const {readQuestions}=await import("./read");
      const preview=await readQuestions(file,existing);
      if(token===serial.current){setRows(preview);setErrorsOnly(preview.some(row=>"error" in row));}
    }catch(e){
      if(token===serial.current)setError(messages[e instanceof FileIssue?e.issue:"file"]);
    }finally{if(token===serial.current)setPending(false);}
  }
  async function download(ext:Extension){
    try{
      const {template}=await import("./templates");
      const url=URL.createObjectURL(await template(ext));
      const anchor=document.createElement("a");
      anchor.href=url;anchor.download="hanami-quiz."+ext;
      anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
    }catch{setError("Không tải được tệp mẫu. Hãy thử lại.");}
  }
  return <>
    <Button type="button" variant="outline" disabled={disabled||existing.length>=MAX_QUESTIONS} onClick={()=>setOpen(true)}>
      <FileUp/>{tr("Nhập câu hỏi")}
    </Button>
    <Dialog open={open} onClose={reset} title={tr("Nhập câu hỏi")} size="wide"
      description={tr("Tệp được đọc trên thiết bị này. Câu mới sẽ được thêm vào cuối bài khi bạn xác nhận.")}>
      <div className="quiz-import">
        <div className="qi-files">
          <div><strong>{tr("Tải mẫu")}</strong><p>{tr("Mỗi dòng là một câu hỏi. Giữ nguyên hàng tiêu đề.")}</p></div>
          <div>{(["xlsx","csv","json"] as const).map(ext=><button type="button" key={ext} onClick={()=>download(ext)}>
            <Download size={16}/>{ext==="xlsx"?"Excel":ext.toUpperCase()}
          </button>)}</div>
        </div>
        <details className="qi-help"><summary>{tr("Cách điền đáp án")}</summary>
          <p>{tr("Chọn một dùng A, B, C hoặc D. Chọn nhiều dùng A,C hoặc A,B,D. Đúng/sai dùng TRUE hoặc FALSE và để trống A–D.")}</p>
          <p>{tr("Câu hỏi tối đa 200 ký tự, mỗi lựa chọn 100 ký tự và lời giải 350 ký tự.")}</p>
        </details>
        <label className="qi-pick">
          <FileUp aria-hidden/><strong>{fileName||tr("Chọn tệp từ máy")}</strong>
          <span>Excel (.xlsx) · CSV · JSON · UTF-8 · 3 MB</span>
          <input type="file" aria-label={tr("Chọn tệp từ máy")} accept=".xlsx,.csv,.json" onChange={e=>{
            const file=e.target.files?.[0];e.target.value="";
            if(file)void read(file);
          }}/>
        </label>
        {pending && <p role="status">{tr("Đang đọc tệp…")}</p>}
        {error && <p role="alert">{tr(error)}</p>}
        {!!rows.length && <>
          <div className="qi-summary">
            <strong role="status">{tr("{0} câu hợp lệ · {1} dòng lỗi",good.length,bad)}</strong>
            {bad>0 && <label><input type="checkbox" checked={errorsOnly} onChange={e=>setErrorsOnly(e.target.checked)}/>{tr("Chỉ hiện lỗi")}</label>}
          </div>
          <section className="qi-preview" tabIndex={0} aria-label={tr("Xem trước câu hỏi")}>
            {rows.filter(row=>!errorsOnly||"error" in row).map(row=>
              <div key={row.line} className="qi-row" data-error={"error" in row}>
                <span>{"error" in row?<TriangleAlert size={16}/>:<Check size={16}/>}{tr("Dòng {0}",row.line)}</span>
                {"error" in row?<strong>{tr(messages[row.error])}</strong>:
                <details><summary lang="ja">{row.question.prompt}</summary>
                  <p>{row.question.options.map((v,i)=>String.fromCharCode(65+i)+". "+(row.question.kind==="boolean"?tr(v):v)).join(" · ")}</p>
                  <strong>{tr("Đáp án")} · {labelsFor(row.question,row.question.correct).map(v=>row.question.kind==="boolean"?tr(v):v).join(", ")}</strong>
                  <p lang="vi">{row.question.explanation}</p>
                </details>}
              </div>)}
          </section>
          {bad>0 && <p role="alert">{tr("Sửa các dòng lỗi rồi chọn lại tệp. Chưa có câu nào được thêm.")}</p>}
        </>}
        <div className="qi-footer">
          <p>{tr("Còn chỗ cho {0} câu.",MAX_QUESTIONS-existing.length)}</p>
          <Button type="button" variant="outline" onClick={reset}>{tr("Hủy")}</Button>
          <Button type="button" disabled={pending||!good.length||!!bad||disabled} onClick={()=>{onAdd(good);reset();}}>
            {good.length?tr("Thêm {0} câu",good.length):tr("Thêm vào quiz")}
          </Button>
        </div>
      </div>
    </Dialog>
  </>;
}
