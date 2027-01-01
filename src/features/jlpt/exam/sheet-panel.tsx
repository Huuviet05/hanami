import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Flag, LayoutGrid, ListChecks } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { subjects } from "../workbook/plan";
import { sheetGroups, toggleMark } from "./answer-sheet";
import type { Item, Sheet } from "./model";
import type { useExam } from "./use-exam";
import s from "./sheet.module.css";

type View = "all" | "blank" | "flags";
type Props = {
  items: Item[];
  sheet: Sheet;
  current: number;
  locked: boolean;
  editing: boolean;
  changeMode: (value:boolean) => void;
  move: (i:number) => void;
  save: ReturnType<typeof useExam>["save"];
};

export function SheetPanel({items,sheet,current,locked,editing,changeMode,move,save}: Props) {
  const tr=useI18n();
  const [view,filter]=useState<View>("all");
  const body=useRef<HTMLDivElement>(null);
  // Follow the question in the desktop sheet without scrolling the paper.
  useLayoutEffect(()=>{
    const panel=body.current;
    if(!panel || panel.scrollHeight<=panel.clientHeight || panel.contains(document.activeElement))return;
    const row=panel.querySelector<HTMLElement>('[aria-current="step"]');
    if(!row)return;
    const bounds=panel.getBoundingClientRect(), cell=row.getBoundingClientRect();
    if(cell.bottom>bounds.bottom)panel.scrollTop+=cell.bottom-bounds.bottom+6;
    else if(cell.top<bounds.top)panel.scrollTop+=cell.top-bounds.top-36;
  },[current,editing,view]);
  const groups=useMemo(()=>sheetGroups(items),[items]);
  const {marks,flags}=sheet;
  const blank=marks.filter(v=>!v).length;
  const listening=items[0].subject==="L";
  const modes={all:tr("Tất cả"),blank:tr("Trống ({0})",blank),flags:tr("Cờ ({0})",flags.length)};
  const empty=view==="blank" ? !blank : view==="flags" && !flags.length;

  return <div className={s.panel}>
    {!listening && <div className={s.controls}>
      <div className={s.switch}>
        <button type="button" aria-pressed={!editing} onClick={()=>changeMode(false)}>
          <LayoutGrid size={16}/>{tr("Bảng số")}
        </button>
        <button type="button" aria-pressed={editing} onClick={()=>{filter("all");changeMode(true);}}>
          <ListChecks size={17}/>{tr("Tô đáp án")}
        </button>
      </div>
      {editing?<p>{tr("Chọn một ô để tô, chọn lại để xóa. Bấm số câu để về đề.")}</p>:
        <div className={s.filters}>
          {(["all","blank","flags"] as const).map(k=>
            <button type="button" key={k} aria-pressed={view===k} onClick={()=>filter(k)}>{modes[k]}</button>)}
        </div>}
    </div>}
    <div ref={body} className={s.body} key={editing?"edit":view}>
      {empty && <p role="status">{view==="blank"?tr("Đã trả lời hết phần này."):tr("Chưa có câu nào gắn cờ.")}</p>}
      {groups.map(({group,subject,rows})=>{
        const visible=rows.filter(({item,offset})=>view==="all" || (view==="blank"?!marks[offset]:flags.includes(item.index)));
        if(!visible.length)return null;
        return <section key={group}>
          <h3><span lang="ja">問題 {group}</span>
            <span>{tr(subjects[subject])}</span>
            <span>{rows.filter(r=>marks[r.offset]).length}/{rows.length}</span>
          </h3>
          <div className={editing?s.rows:s.grid}>
            {visible.map(({item,offset:i})=>{
              const n=listening?item.number:i+1;
              const mark=marks[i];
              const flagged=flags.includes(item.index);
              const title=tr("Câu hỏi {0}",n);
              const label=title+" · "+(mark?tr("Đã chọn {0}",mark):tr("Chưa trả lời"))+
                (flagged?" · "+tr("Xem lại"):"");
              const index=<>{n}{flagged && <Flag size={12} aria-hidden fill="currentColor"/>}</>;
              const selected=item.index===current?"step":undefined;
              const value=<span aria-hidden>{mark||"–"}</span>;
              if(listening)return <div key={i} className={s.cell} aria-current={selected} data-mark={!!mark}>
                <span className="sr-only">{label}</span><span aria-hidden>{n}</span>{value}
              </div>;
              if(!editing)return <button type="button" key={i} className={s.cell} disabled={locked}
                aria-label={label} aria-current={selected} data-mark={!!mark} onClick={()=>move(i)}>
                {index}{value}
              </button>;
              return <div className={s.row} role="group" aria-label={title} key={i}>
                <button type="button" aria-label={label} aria-current={selected} disabled={locked}
                  onClick={()=>move(i)}>{index}</button>
                {Array.from({length:item.choices},(_,k)=>
                  <button type="button" key={k} disabled={locked} aria-pressed={mark===k+1}
                    aria-label={tr("Câu {0}, phương án {1}",n,k+1)}
                    onClick={()=>save(prev=>({pos:item.index,marks:toggleMark(prev,i,k+1)}))}>
                    <span>{k+1}</span>
                  </button>)}
              </div>;
            })}
          </div>
        </section>;
      })}
    </div>
  </div>;
}
