import { useEffect, useState, type ReactNode } from "react";
import { BookOpenText, Keyboard, Languages } from "lucide-react";
import { useI18n } from "@/i18n/client";
import type { Session } from "../session/cache";
import type { Api } from "../exam/client";
import type { Item } from "../exam/model";
import { ReadingTools, parser, type Selection } from "./reader";
import { LookupDialog } from "./lookup-dialog";
import s from "./reader.module.css";

type Props = {
  api: Api; id:string; period:Session; item:Item; enabled:boolean; children:ReactNode;
};

export function StudyTools({api,id,period,item,enabled,children}: Props) {
  const tr = useI18n();
  const [ruby,toggle] = useState(false);
  const [lookup,activate] = useState(false);
  const [selected,pick] = useState<Selection>();
  const [engine,set] = useState<ReturnType<typeof parser>>();
  const [status,report] = useState<"ready"|"failed">();
  const [attempt,retry] = useState(0);
  const active = enabled && (ruby || lookup);
  useEffect(() => {
    if (!active) return;
    let live = true;
    let instance: ReturnType<typeof parser> | undefined;
    Promise.resolve().then(() => {
      if (!live) return;
      report(undefined);
      instance = parser(() => { if (live) report("ready"); },() => { if (live) report("failed"); });
      set(instance);
    }).catch(() => { if (live) report("failed"); });
    return () => { live = false; instance?.close(); };
  }, [active,attempt]);

  const ready = status === "ready" && engine;
  return <>
    {enabled && <div className={s.tools}>
      <button type="button" aria-pressed={lookup} onClick={() => activate(!lookup)}>
        <BookOpenText size={17}/>{tr("Tra từ")}
      </button>
      <button type="button" aria-pressed={ruby} onClick={() => toggle(!ruby)}>
        <Languages size={17}/>Furigana
      </button>
      {lookup && <button type="button" onClick={() => pick({surface:"",sentence:""})}><Keyboard size={17}/>{tr("Gõ từ")}</button>}
      {active && <small role="status">
        {status === "failed" ? <>{tr("Không tải được bộ tách từ. Bạn vẫn có thể gõ từ để tra.")} <button type="button" onClick={() => retry(n => n+1)}>{tr("Thử lại")}</button></> :
          !ready ? tr("Đang mở từ điển Nhật trên thiết bị…") :
          <>{lookup && tr("Chạm vào từ trong đề hoặc lời giải để xem nghĩa.")} {ruby && tr("Cách đọc tự động có thể sai với tên riêng và từ nhiều cách đọc.")}</>}
      </small>}
    </div>}
    <ReadingTools.Provider value={enabled ? {ruby,lookup,parse:active && ready ? engine.parse : undefined,pick} : null}>
      {children}
    </ReadingTools.Provider>
    {enabled && selected && <LookupDialog api={api} id={id} item={item} period={period} selection={selected} close={() => pick(undefined)}/>}
  </>;
}
