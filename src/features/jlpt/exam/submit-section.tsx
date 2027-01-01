import { Clock3, Flag, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useI18n } from "@/i18n/client";
import { clock, parts } from "./model";

export function SubmitSection({open,stage,seconds,blank,marked,disabled,close,submit}:{
  open:boolean; stage:number; seconds:number; blank:number; marked:number;
  disabled:boolean; close:()=>void; submit:()=>void;
}) {
  const tr=useI18n();
  const last=stage===2;
  return <Dialog open={open} title={last?tr("Nộp bài thi N3?"):tr("Nộp và khóa phần này?")} onClose={close}>
    <div className="flex flex-wrap items-center justify-between gap-2 border-y border-line py-3 font-semibold">
      <span>{tr(parts[stage])}</span>
      <span className="flex items-center gap-2 tabular-nums"><Clock3 size={18}/>{clock(seconds)}</span>
    </div>
    <p className="my-4 flex flex-wrap items-center gap-2 font-semibold">
      <span className={blank?"text-accent":""}>{tr("Còn {0} câu trống",blank)}</span>
      {!last && <><Flag aria-hidden size={16}/>{tr("{0} câu đánh dấu",marked)}</>}
    </p>
    <p>{last?tr("Sau khi nộp, bạn sẽ xem điểm và lời giải."):
      tr("Bạn sẽ không thể sửa phần này. Phần tiếp theo chỉ tính giờ khi bạn bấm bắt đầu.")}</p>
    <div className="mt-5 flex flex-wrap gap-3">
      <Button className="h-auto min-h-11 flex-auto whitespace-normal" variant="outline" onClick={close}>
        {tr("Quay lại làm bài")}
      </Button>
      <Button className="h-auto min-h-11 flex-auto whitespace-normal" disabled={disabled} onClick={submit}>
        <Send/>{last?tr("Nộp bài thi"):tr("Nộp và khóa phần")}
      </Button>
    </div>
  </Dialog>;
}
