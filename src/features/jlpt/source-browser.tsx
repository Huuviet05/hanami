"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Bookmark, BookmarkCheck, CircleHelp } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { jlptLevel } from "../quiz/model";
import { archiveUrl, books, externalPractice, historicalBooks, periodKey, sessions, years, type Period } from "./sources";
import { catalog } from "./session/catalog";
import { SheetLauncher } from "./sheet-launcher";
import { usePracticeMark } from "./use-practice-mark";
import styles from "./archive.module.css";

export function SourceBrowser({ period, owner, showBooks }: {
  period: Period; owner: string; showBooks: boolean;
}) {
  const tr = useI18n();
  return (
    <div className={styles.root}>
      <nav aria-label={tr("Cấp JLPT")} className={styles.levels}>
        {jlptLevel.options.map((level) => {
          const month = sessions(level, period.year).includes(period.month) ? period.month : 12;
          return (
            <Link key={level} aria-current={period.level === level ? "true" : undefined} scroll={false}
              href={archiveUrl({ ...period, level, month }) + (showBooks ? "&view=books" : "")}>
              {level}
            </Link>
          );
        })}
      </nav>
      {showBooks ? <Workbooks level={period.level} /> : (
        <>
          <div className={styles.layout}>
            <section className="min-w-0">
              <h2>{tr("Chọn kỳ thi")}</h2>
              <p className={styles.explain}>{tr("Đây là lịch các kỳ đã tổ chức, không phải danh sách đề đã phát hành.")}</p>
              <nav aria-label={tr("Năm thi")} className={styles.years}>
                {years.map((year) => (
                  <Link key={year} scroll={false} aria-current={period.year === year ? "true" : undefined}
                    href={archiveUrl({ ...period, year, month: sessions(period.level, year).includes(period.month) ? period.month : 12 })}>
                    {year}
                  </Link>
                ))}
              </nav>
              <nav aria-label={tr("Kỳ tháng")} className={styles.months}>
                {sessions(period.level, period.year).map((month) => (
                  <Link key={month} scroll={false} href={archiveUrl({ ...period, month })}
                    aria-current={period.month === month ? "true" : undefined}>
                    {month === 12 ? tr("Tháng 12") : tr("Tháng 7")}
                  </Link>
                ))}
              </nav>
              {period.year === 2020 && <p className={styles.explain}>{tr("Kỳ tháng 7/2020 đã bị hủy trên toàn thế giới.")}</p>}
              {period.year === 2010 && sessions(period.level, 2010).length === 1 &&
                <p className={styles.explain}>{tr("Tháng 7/2010 chỉ thi N1, N2 và N3.")}</p>}
            </section>
            <SessionDetails key={periodKey(period)} period={period} owner={owner} />
          </div>
          <div className={styles.sources}>
            <Link href={archiveUrl(period) + "&view=books"}>
              <BookOpen size={18}/>{tr("Xem tuyển tập câu từng thi")}
            </Link>
            <External href="https://www.jlpt.jp/e/statistics/index.html" label={tr("Thống kê các kỳ thi trên JLPT")} />
            <span className="text-sm text-muted">{tr("Trang JLPT có thể tạm bảo trì.")}</span>
          </div>
        </>
      )}
    </div>
  );
}

function External({ href, label }: { href: string; label: string }) {
  const tr = useI18n();
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" title={tr("Mở trong thẻ mới")}>
      {label}<ArrowUpRight size={16} aria-hidden />
    </a>
  );
}

function SessionDetails({ period, owner }: { period: Period; owner: string }) {
  const tr = useI18n();
  const source = externalPractice(period);
  const id = period.year + "-" + String(period.month).padStart(2, "0");
  const mark = usePracticeMark(owner, periodKey(period));
  const available = period.level === "N3" && Object.hasOwn(catalog, id);
  const title = period.level + " · " + tr("Tháng {0}/{1}", period.month, period.year);

  return (
    <section className={styles.detail}>
      <div className={styles.band}>
        <h2 aria-live="polite">{title}</h2>
        <span aria-hidden lang="ja">{period.month}月</span>
      </div>
      <div className={styles.inner}>
        {available ? <h3><BookOpen size={18}/>{tr("Luyện trực tiếp trên Hanami")}</h3> : <h3><CircleHelp size={18} />{tr("Chưa có đề gốc đã xác minh")}</h3>}
        <p className={styles.explain}>{available ? tr("Đề ôn tập theo nhãn kỳ của LearnWithSubs. Chưa xác minh là nguyên đề do ban tổ chức công bố.") : tr("Hanami chưa có bản đề gốc được phép phát hành cho kỳ này. Bạn có thể dùng phiếu trả lời cùng tài liệu của mình.")}</p>
        {available && (
          <Link className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-accent hover:underline"
            href={"/jlpt/n3/theo-ky?ky=" + id}>
            <BookOpen size={18}/>{tr("Làm đề ôn tập kỳ này trong Hanami")}
          </Link>
        )}
        <SheetLauncher title={title} />
        <div className={styles.ref}>
          <h3>{tr("Đề ôn tập bên ngoài")}</h3>
          <p className={styles.explain}>
            {source.kind === "session"
              ? tr("Trang bên ngoài ghi đây là đề ôn tập. Hanami chưa xác minh được bản gốc theo kỳ.")
              : tr("Trang theo cấp có thể gồm đề mô phỏng. Hãy kiểm tra lại kỳ và nguồn trước khi luyện.")}
          </p>
          <External href={source.url} label={source.kind === "session"
            ? tr("Mở bài ôn tập trên Ôn JLPT") : tr("Tra cứu {0} trên Ôn JLPT", period.level)} />
        </div>
        <button className={styles.mark} aria-pressed={mark.marked} onClick={mark.toggle}>
          {mark.marked ? <BookmarkCheck size={18}/> : <Bookmark size={18}/>}
          {mark.marked ? tr("Đã luyện trên máy này") : tr("Đánh dấu đã luyện")}
        </button>
        {mark.failed && <p role="alert" className="text-accent">{tr("Không lưu được dấu trên trình duyệt này.")}</p>}
        {!mark.marked && <p className="text-xs text-muted">{tr("Dấu đã luyện chỉ lưu trên trình duyệt này.")}</p>}
      </div>
    </section>
  );
}

function Workbooks({ level }: { level: Period["level"] }) {
  const tr = useI18n();
  return (
    <section>
      <h2>{tr("Câu từng thi do ban tổ chức tuyển chọn")}</h2>
      <p className={styles.explain}>{tr("Hai tập do Japan Foundation và JEES biên soạn từ câu từng thi sau khi JLPT đổi cấu trúc năm 2010. Năm dưới đây là năm xuất bản, không xác định kỳ thi của từng câu.")}</p>
      <div className={styles.books}>
        {books(level).map((book) => {
          const label = level + " · " + tr("Tập {0}", book.volume);
          return (
            <article key={book.isbn}>
              <div aria-hidden className={styles.spine} lang="ja">公式問題集</div>
              <div className="min-w-0">
                <h3>{label}</h3>
                <p className="mt-1">{tr("Xuất bản năm {0}", book.published)}</p>
                <p className="my-1 text-sm text-muted">ISBN {book.isbn}</p>
                <External href={book.url} label={tr("Xem thông tin sách")} />
                <SheetLauncher title={label} />
              </div>
            </article>
          );
        })}
      </div>
      <div className={styles.sources}>
        <External href="https://www.jpf.go.jp/e/publish/japanese/index.html" label={tr("Nguồn từ Japan Foundation")} />
        <External href="https://www.jlpt.jp/e/samples/sampleindex.html" label={tr("Tuyển tập PDF và âm thanh trên JLPT")} />
        <span className="text-sm text-muted">{tr("Trang JLPT có thể tạm bảo trì.")}</span>
      </div>
      <details className="mt-6">
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">{tr("Đề và đáp án trước năm 2010")}</summary>
        <p className={styles.explain}>{tr("Thư viện Quốc hội Nhật Bản có hồ sơ sách đề và đáp án của các kỳ dưới đây. Hệ cấp cũ 1–4 không tương ứng trực tiếp với N1–N5. Liên kết mở thông tin sách, không có bản đề trực tuyến.")}</p>
        {historicalBooks.map((volume) => (
          <div key={volume.record} className="flex flex-wrap items-center justify-between gap-x-4 border-b border-line py-2">
            <span lang="ja">{volume.title}</span>
            <External href={"https://ndlsearch.ndl.go.jp/books/R100000002-I" + volume.record} label={"ISBN " + volume.isbn} />
          </div>
        ))}
      </details>
    </section>
  );
}
