import { useEffect, useState } from "react";
import { Download, Search } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Editor } from "@/features/cards/editor";
import { label, type Session } from "../session/cache";
import type { Item } from "../exam/model";
import type { Api } from "../exam/client";
import { subjects } from "../workbook/plan";
import { excerpt, plain, type Hit, type Lookup } from "./lexicon";
import type { Selection } from "./reader";
import s from "./reader.module.css";

type Props = { api:Api; id:string; item:Item; period:Session; selection:Selection; close:()=>void };

export function LookupDialog({api,id,item,period,selection,close}:Props) {
  const tr = useI18n();
  const [input,edit] = useState(selection.surface);
  const [query,search] = useState<Lookup>(selection);
  const [hits,set] = useState<Hit[]>();
  const [deck,savedDeck] = useState<string>();
  const [failure,fail] = useState(false);
  const source = "JLPT N3 · " + label(period) + " · " + tr(subjects[item.subject]) + " · " + tr("Câu {0}",item.number);
  const { surface, reading, lemma } = query;
  const prompt = plain(item.prompt);
  const focus = surface === selection.surface ? selection.sentence : "";
  const ja = focus && focus !== surface ? focus : prompt.includes(surface) ? excerpt(prompt,surface) : focus;
  const example = {ja: ja || surface, vi:source};
  const draft = {example, owner:api.account, onSaved:savedDeck};
  useEffect(() => {
    if (!query.surface) return;
    let live = true;
    api.review<Hit[]>({op:"lookup",id,index:item.index,surface,reading,lemma})
      .then(rows => { if (live) set(rows); })
      .catch(() => { if (live) fail(true); });
    return () => { live = false; };
  },[api,id,item.index,query,surface,reading,lemma]);

  function submit() {
    const text = input.trim();
    if (!text) return;
    set(undefined); fail(false);
    search(text === selection.surface ? {...selection} : {surface:text});
  }
  const exact = hits?.filter(h => h.exact) ?? [];
  const related = hits?.filter(h => !h.exact) ?? [];
  function result(row: Hit, i: number) {
    return <li className={s.hit} key={i}>
      <p><b lang="ja">{row.surface}</b> <span lang="ja">{row.reading}</span>
        <br/><span lang="vi">{row.gloss}</span><br/><small>{row.level ?? tr("Từ trong lời giải")}</small></p>
      <Editor draft={{...draft, surface:row.surface, reading:row.reading, gloss:row.gloss}}/>
    </li>;
  }
  return <Dialog open title={tr("Tra từ")} onClose={close}>
    <form className={"account " + s.search} onSubmit={event => {event.preventDefault();submit();}}>
      <label>{tr("Từ, cách đọc hoặc nghĩa")}
        <input maxLength={60} value={input} onChange={event=>edit(event.target.value)}
          onKeyDown={event => {if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) event.preventDefault();}}/>
      </label>
      <Button type="submit" aria-label={tr("Tìm kiếm")} disabled={!input.trim()}><Search/></Button>
    </form>
    {!!surface && <>
      {ja && <p lang="ja" className={s.example}>{ja}</p>}
      {(reading || (lemma && lemma!==surface)) && <p lang="ja">{[surface,reading,lemma !== surface && lemma].filter(Boolean).join(" · ")}</p>}
      {failure ? <p role="alert" className="my-3">{tr("Chưa tra được từ. Hãy thử lại hoặc mở lại bài đã nộp.")}</p> :
        !hits ? <p role="status" className="my-3">{tr("Đang tải…")}</p> :
          <>
            {!!exact.length && <ul>{exact.map(result)}</ul>}
            {!exact.length && <div className="my-4 grid gap-3">
              <p>{tr("Chưa có nghĩa khớp trong kho từ. Bạn có thể sửa từ tìm kiếm hoặc tự điền nghĩa khi lưu.")}</p>
              <Editor draft={{...draft,surface,reading:reading ?? "",gloss:""}}/>
            </div>}
            {!!related.length && <details>
              <summary className="min-h-11 cursor-pointer py-2">{tr("Từ liên quan")} · {related.length}</summary>
              <ul>{related.map(result)}</ul>
            </details>}
          </>}
    </>}
    <p className="mt-3 text-sm text-muted">{tr("Thẻ lưu trong Hanami dùng lịch FSRS. Xuất TSV để nhập vào Anki, không kèm lịch ôn.")}</p>
    {deck && <a className={s.export} href={"/bo-the?action=export&deck=" + encodeURIComponent(deck)} target="_blank" rel="noopener noreferrer">
      <Download size={17}/>{tr("Xuất bộ thẻ sang Anki")}
    </a>}
  </Dialog>;
}
