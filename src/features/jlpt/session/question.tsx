import { InlineJapanese, ReadingTools } from "../review/reader";
import { useContext, useEffect, useState } from "react";
import Image from "next/image";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { SessionBook, SessionItem } from "./cache";
import styles from "./session.module.css";

export function Asset({ book, name }: { book: Pick<SessionBook, "asset">; name: string }) {
  const tr = useI18n();
  const [attempt, retry] = useState(0);
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    let url = "";
    book.asset(name).then(blob => {
      if (live) {
        url = URL.createObjectURL(blob);
        setSrc(url);
      }
    }).catch(() => { if (live) setFailed(true); });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [name, book, attempt]);
  if (failed) return (
    <div role="alert" className="my-3 text-sm">
      {name.endsWith(".mp3") ? tr("Không tải được âm thanh.") : tr("Không tải được hình minh họa.")}{" "}
      <Button variant="outline" onClick={() => { setSrc(""); setFailed(false); retry(n => n + 1); }}>
        {tr("Thử lại")}
      </Button>
    </div>
  );
  if (!src) return <p role="status">{tr("Đang kiểm tra tệp…")}</p>;
  return name.endsWith(".mp3")
    ? <audio controls lang="ja" className="my-3 w-full min-w-0" aria-label={tr("Nghe hiểu")} preload="metadata" src={src} onError={() => setFailed(true)}/>
    : <Image unoptimized width={720} height={512} className={styles.diagram} alt={tr("Hình minh họa câu nghe")}
      src={src} onError={() => setFailed(true)}/>;
}

// Render plain text and the original ruby readings, never HTML from the source.
export function Japanese({ value, reading = true, sentence }: { value: string; reading?: boolean; sentence?: string }) {
  const tools = useContext(ReadingTools);
  return <>{value.split(/(｜[^｜《》\n]+《[^《》\n]+》|【[^】\n]+】)/u).map((token, i) => {
    const ruby = /^｜(.+)《(.+)》$/u.exec(token);
    if (tools) {
      if (ruby) return <InlineJapanese key={i} text={ruby[1]} sentence={value} reading={ruby[2]}/>;
      if (token.startsWith("【") && token.endsWith("】"))
        return <u key={i}><Japanese value={token.slice(1,-1)} sentence={value}/></u>;
      return <InlineJapanese key={i} text={token} sentence={sentence ?? value}/>;
    }
    if (ruby) return reading ? <ruby key={i}>{ruby[1]}<rt>{ruby[2]}</rt></ruby> : ruby[1];
    if (token.startsWith("【") && token.endsWith("】")) return <u key={i}>{token.slice(1, -1)}</u>;
    return token;
  })}</>;
}

export function Passage({ item, full = false }: { item: SessionItem; full?: boolean }) {
  return (
    <div className={styles.passage} data-full={full} tabIndex={!full || item.tables?.length ? 0 : undefined}>
      {item.passage?.split(/(⧉\d+⧉)/).map((fragment, i) => {
        const rows = /^⧉(\d+)⧉$/.exec(fragment);
        if (!rows) return <Japanese key={i} value={fragment}/>;
        return (
          <table key={i}><tbody>
            {item.tables?.[Number(rows[1])]?.map((row, y) => (
              <tr key={y}>{row.map(([text, width, height], x) => (
                <td key={x} colSpan={width} rowSpan={height}><Japanese value={text}/></td>
              ))}</tr>
            ))}
          </tbody></table>
        );
      })}
    </div>
  );
}

export function Question({ item, book, mark, correct, choose, locked }: {
  item: SessionItem; book: Pick<SessionBook, "asset">; mark: number; correct?: number; choose: (n: number) => void; locked: boolean;
}) {
  const tr = useI18n();
  const showReading = !item.id.startsWith("v");
  const instruction = useInstruction(item.kind);
  return (
    <section key={item.id} className={styles.question}>
      <header>
        <strong lang="ja">{item.kind}</strong>
        <span>{tr("Nhóm {0}", item.group)} · {tr("Câu {0}", item.number)}</span>
      </header>
      {instruction && <p className="mt-3 text-sm text-muted">{instruction}</p>}
      <div className={styles.document} lang="ja">
        {item.passage && <Passage key={item.id} item={item}/>}
        {item.images?.map(name => <Asset key={name} book={book} name={name}/>)}
        {item.prompt && <p className={styles.prompt}><Japanese value={item.prompt} reading={showReading}/></p>}
      </div>
      <Options item={item} mark={mark} correct={correct} locked={locked} choose={choose}/>
    </section>
  );
}

export function useInstruction(kind: string) {
  const tr = useI18n();
  switch (kind) {
    case "読み方": return tr("Chọn cách đọc của phần gạch chân.");
    case "漢字表記": return tr("Chọn cách viết của phần gạch chân.");
    case "言い換え類義": return tr("Chọn từ gần nghĩa nhất với phần gạch chân.");
    case "用法": return tr("Chọn câu dùng đúng từ đã cho.");
    case "文の組み立て": return tr("Chọn phương án ở vị trí ★ khi sắp xếp đúng câu.");
    case "文脈規定":
    case "文章の文法":
    case "文法形式の判断": return tr("Chọn phương án phù hợp với chỗ trống.");
    default: return null;
  }
}

export function Options({ item, mark, correct, locked, choose }: {
  item: SessionItem; mark: number; correct?: number; locked: boolean; choose: (value: number) => void;
}) {
  const tr = useI18n();
  const showReading = !item.id.startsWith("v");
  const tools = useContext(ReadingTools);
  const Tag = tools && locked ? "div" : "button";
  return item.options.some(Boolean) ? (
    <div role="group" aria-label={tr("Phương án trả lời")} className={styles.options}>
      {item.options.map((option, i) => {
        const n = i + 1;
        return (
          <Tag key={n} {...(Tag === "button" ? { type:"button" as const, disabled:locked, "aria-pressed":mark===n, onClick:()=>choose(n) } :
              { "data-picked":mark===n })}
            data-result={correct === n ? "right" : correct && mark === n ? "wrong" : undefined}>
            <span>{n}</span><span lang="ja"><Japanese value={option} reading={showReading}/></span>
            {correct === undefined && mark === n && <Check aria-hidden size={17}/>}
            {correct === n ? <Check size={18}/> : correct && mark === n ? <X size={18}/> : null}
          </Tag>
        );
      })}
    </div>
  ) : <p className="text-sm text-muted">{tr("Nghe đoạn ghi âm và chọn số tương ứng trên phiếu.")}</p>;
}
