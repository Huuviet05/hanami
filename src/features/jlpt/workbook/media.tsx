import { useEffect, useState } from "react";
import Image from "next/image";
import { Headphones, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { Edition, Item, Subject } from "./plan";
import type { Review, Workbook } from "./pack";
import styles from "./workbook.module.css";

type Context = { book: Workbook; year: Edition; item: Item };

function Media({ book, year, subject, page, review, track, file }: {
  book: Workbook; year: Edition; subject?: Subject; page?: number;
  review?: Review; track?: string; file?: File;
}) {
  const tr = useI18n();
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    let src: string | undefined;
    async function load() {
      if (file) return file;
      if (track) return book.audio(year, track);
      if (page && review) return review.script(page);
      if (page && subject) return book.page(year, subject, page);
      throw new Error("Missing page");
    }
    load().then(blob => {
      if (active) {
        src = URL.createObjectURL(blob);
        setUrl(src);
      }
    }).catch(() => { if (active) setError(true); });
    return () => {
      active = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [book, year, subject, page, review, track, file]);

  if (error) return <p className="bg-panel p-3" role="alert">{tr("Không đọc được trang hoặc âm thanh. Hãy kiểm tra lại tệp.")}</p>;
  if (!url) return <p role="status" className="bg-panel p-3">{tr("Đang kiểm tra tệp…")}</p>;
  if (file || track) return <audio lang="ja" aria-label={tr("Nghe hiểu")} controls preload="metadata" src={url}
    onError={() => setError(true)} />;
  return <Image lang="ja" alt={review ? tr("Lời thoại · trang {0}", page!) : tr("Đề N3 · trang {0}", page!)}
    unoptimized width={1344} height={1900} src={url} onError={() => setError(true)}/>;
}

export function AudioPlayer({ book, year, item }: Context) {
  const tr = useI18n();
  const [tracks, setTracks] = useState<Record<number, File>>({});
  const file = tracks[item.group];
  return (
    <div className={styles.audio}>
      {item.track && book.hasAudio(year) ? <Media key={item.track} {...{ book, year, track: item.track }}/> : (
        <>
          <label>
            <span><Headphones size={18}/> {tr("Chọn MP3 cho nhóm {0} của tập 2", item.group)}</span>
            <input key={item.group} type="file" accept=".mp3,audio/mpeg" onChange={e => {
              const chosen = e.target.files?.[0];
              if (chosen) setTracks(old => ({ ...old, [item.group]: chosen }));
            }}/>
          </label>
          {file ? <>
            <small>{file.name}</small>
            <Media key={item.group + ":" + file.name + file.lastModified} {...{ file, book, year }}/>
          </> : <p className="text-sm text-muted">{tr("Gói chưa có âm thanh tập 2. Mở Hanami-N3-Full.zip để nghe từng câu hoặc chọn MP3 riêng cho nhóm này.")}</p>}
        </>
      )}
    </div>
  );
}

export function Paper({ book, year, item, subject, review }: Context & { subject: Subject; review?: Review }) {
  const tr = useI18n();
  const [zoom, setZoom] = useState(1);
  const [script, showScript] = useState(false);
  const [instructionFor, setInstructionFor] = useState<string>();
  const question = item.group + "-" + item.number;
  const directions = !script && instructionFor === question && item.instructions;
  const transcript = script && subject === "L" ? review : undefined;
  const pages = transcript ? item.script : directions ? [directions] : item.pages;
  return (
    <section className={styles.paper}>
      <div className={styles.toolbar}>
        <strong lang="ja">問題 {item.group} · {item.number} 番</strong>
        {item.instructions && !script && (
          <Button variant="ghost" size="small" aria-pressed={!!directions}
            onClick={() => setInstructionFor(directions ? undefined : question)}>
            {directions ? tr("Xem đề") : tr("Hướng dẫn")}
          </Button>
        )}
        {subject === "L" && review && !directions && (
          <Button variant="soft" size="small" aria-pressed={script} onClick={() => showScript(!script)}>
            {script ? tr("Xem đề") : tr("Xem lời thoại")}
          </Button>
        )}
        <div className="ml-auto flex items-center">
          <Button size="icon" variant="ghost" disabled={zoom <= 1} aria-label={tr("Thu nhỏ trang")} onClick={() => setZoom(zoom - 0.5)}><ZoomOut/></Button>
          <span className="text-sm">{zoom * 100}%</span>
          <Button size="icon" variant="ghost" disabled={zoom >= 3} aria-label={tr("Phóng to")} onClick={() => setZoom(zoom + 0.5)}><ZoomIn/></Button>
        </div>
      </div>
      <div key={(transcript ? "script" : "test") + pages.join("-")} className={styles.viewport} tabIndex={0}
        role="region" aria-label={tr("Trang đề và lời thoại")}>
        <div style={{ width: zoom * 100 + "%" }}>
          {pages.map(page => <Media key={page} {...{ book, year, subject, page, review: transcript }} />)}
        </div>
      </div>
    </section>
  );
}
