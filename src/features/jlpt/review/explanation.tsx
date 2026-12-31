import { useEffect, useState } from "react";
import { BookOpenText, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { label, reference, type Session } from "../session/cache";
import type { Api } from "../exam/client";
import type { Item } from "../exam/model";
import { exampleText, matches, type Solution } from "./solutions";
import { InlineJapanese } from "./reader";
import s from "./review.module.css";

function Text({ value }: { value: string }) {
  return <span lang="vi" className="whitespace-pre-line">{value.split(/([\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}々ー「」。、・]+)/u)
    .map((piece,i) => i%2 ? <span key={i} lang="ja"><InlineJapanese text={piece}/></span> : piece)}</span>;
}

type Props = { api: Api; id: string; period: Session; item: Item; mark: number; single?: boolean };

export function Explanation({ api, id, period, item, mark, single }: Props) {
  const tr = useI18n();
  const [attempt, refresh] = useState(0);
  const [rows, set] = useState<Solution[]>();
  const index = single ? item.index : undefined;
  useEffect(() => {
    let live = true;
    api.review<Solution[]>({ op: "solutions", id, index })
      .then(data => { if (live) set(data); })
      .catch(() => { if (live) set([]); });
    return () => { live = false; };
  }, [api, id, attempt, index]);

  if (!rows) return <p role="status" className="py-5">{tr("Đang tải lời giải…")}</p>;
  const row = rows[single ? 0 : item.index];
  if (!row || !matches(row, item)) return <div role="alert" className="flex flex-wrap items-center gap-3 py-5">
    {tr("Chưa mở được lời giải cho phiên bản đề này.")}
    <Button variant="outline" onClick={() => { set(undefined); refresh(n => n+1); }}>{tr("Thử lại")}</Button>
  </div>;
  const source = row.source === "lw" ? "LearnWithSubs" : "Gokakuya";
  const url = row.source === "lw" ? reference(period,item.subject) : "https://gokakuya.com/de-thi/n3-" + period + "/dap-an";
  return <section className={s.solution} key={item.index}>
    <h2><BookOpenText aria-hidden size={21}/>{tr("Lời giải tiếng Việt")}</h2>
    {row.warning && <p className={s.warning}><Text value={row.warning}/></p>}
    <p><Text value={row.reason}/></p>
    {row.example && <p><b>{tr("Ví dụ")}</b> · <Text value={exampleText(row.example)}/></p>}
    {row.notes?.some(Boolean) && <details open={!!mark && mark !== row.key}>
      <summary>{tr("Phân tích các phương án")}</summary>
      <ol>{row.notes.map((note,i) => note && <li key={i}>
        <b className={row.key === i+1 ? "text-success" : mark === i+1 ? "text-accent" : ""}>
          {row.key === i+1 ? tr("Đáp án {0}",i+1) : mark === i+1 ? tr("Đã chọn {0}",i+1) : i+1}
        </b> · <Text value={note}/>
      </li>)}</ol>
    </details>}
    {row.translation && <details><summary>{row.subject === "L" ? tr("Lời thoại và bản dịch") : tr("Bản dịch")}</summary>
      <p><Text value={row.translation}/></p></details>}
    {!!row.words?.length && <details><summary>{tr("Từ và cụm từ cần nhớ")}</summary>
      <ul>{row.words.map((word,i) => <li key={i}><Text value={word}/></li>)}</ul></details>}
    <footer>{tr("Nguồn lời giải")} · {row.source === "hanami" ? "Hanami" :
      <a href={url} target="_blank" rel="noopener noreferrer">{source} · {label(period)} <ExternalLink size={14} aria-hidden/></a>}
    </footer>
  </section>;
}
