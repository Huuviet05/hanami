import { getI18n } from "@/i18n/server";
import Form from "next/form";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookOpen, LogIn, Search } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { buttonVariants } from "@/components/ui/button";
import { course } from "@/features/word-sets/course-data";
import { N1 } from "@/features/word-sets/examples/n1";
import { N2 } from "@/features/word-sets/examples/n2";
import { N3 } from "@/features/word-sets/examples/n3";
import { N4 } from "@/features/word-sets/examples/n4";
import { N5 } from "@/features/word-sets/examples/n5";
import { courseLink, levels } from "@/features/word-sets/course";
import { GuestCourseImport } from "@/features/word-sets/guest-course-import";
import { sectionFor, sectionLabel, sectionLink, sectionsFor } from "@/features/word-sets/sections";
import { CourseLesson } from "@/features/word-sets/course-lesson";
import "./course.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return {
    title: tr("Từ vựng Nhật – Việt"),
    description: tr("Học từ vựng từ N5 đến N1 theo bài. Tra cách đọc, xem nghĩa tiếng Việt và luyện thẻ."),
  };
}

const examples = { N1, N2, N3, N4, N5 };
const courses = levels.map(level => {
  const units = course.contents.filter(u => u.level === level);
  return { level, units, sections: units.flatMap(sectionsFor) };
});

const totalLessons = courses.reduce((sum, c) => sum + c.sections.length, 0);
function termLabel(term: {level: string; unit: number; stt: number}) {
  const unit = course.contents.find(u => u.level === term.level && u.unit === term.unit)!;
  return sectionLabel(sectionFor(unit, undefined, term.stt));
}

async function SearchResults({ query, page }: { query: string; page: number }) {
  const tr = await getI18n();
  const results = course.search(query);
  const pages = Math.ceil(results.length / 30);
  const now = Math.max(1, Math.min(pages, page || 1));
  const link = (n: number) => "/bo-tu-vung?q=" + encodeURIComponent(query) + "&trang=" + n;
  return (
    <section className="surface overflow-hidden" aria-label={tr("Kết quả tìm từ")}>
      <header className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3 sm:px-6">
        <h2>{tr("{0} kết quả cho “{1}”", results.length.toLocaleString(tr.locale), query)}</h2>
        <Link className={buttonVariants({ variant: "ghost", size: "small" })} href="/bo-tu-vung">
          <ArrowLeft /> {tr("Mục lục")}
        </Link>
      </header>
      {results.length === 0 && <p className="p-6">{tr("Thử cách đọc bằng kana, nghĩa tiếng Việt hoặc số thứ tự.")}</p>}
      <ul className="divide-y">
        {results.slice((now - 1) * 30, now * 30).map(t => (
          <li key={t.id}>
            <Link prefetch={false} className="vocab-result" href={courseLink(t, t.stt)}>
              <span>
                <strong lang="ja">{t.word}</strong>
                {t.word !== t.kana && <span className="ml-3 text-muted" lang="ja">{t.kana}</span>}
                <span lang="vi" className="block text-sm">{t.meaning_vi}</span>
              </span>
              <span className="text-sm text-muted">{t.level} · {tr.section(termLabel(t))} · #{t.stt}</span>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      {pages > 1 && (
        <nav aria-label={tr("Trang kết quả")} className="flex flex-wrap items-center justify-center gap-4 border-t p-3">
          {now > 1 && <Link className={buttonVariants({ variant: "outline" })} href={link(now - 1)}>{tr("Trước")}</Link>}
          <span>{now} / {pages}</span>
          {now < pages && <Link className={buttonVariants({ variant: "outline" })} href={link(now + 1)}>{tr("Sau")}</Link>}
        </nav>
      )}
    </section>
  );
}

export default async function Vocabulary({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const tr = await getI18n();
  const [params, user] = await Promise.all([searchParams, session()]);
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const { units, sections } = courses.find(c => c.level === params.cap) ?? courses[0];
  const unit = units.find(u => u.unit === Number(params.bai)) ?? units[0];
  const stt = Number(params.tu);
  const part = sectionFor(unit, Number(params.phan), stt);
  const words = course.wordsFor(unit).filter(w => w.stt >= part.from && w.stt <= part.to);
  const next = sections.find(s => s.from === part.to + 1);
  const storage = "hanami:vocab:v1:" + (user?.id ?? "guest");
  return (
    <Frame role={user?.role}>
      {user && <GuestCourseImport key={user.id} owner={user.id} onCourse />}
      <div className="vocab-head">
        <div>
          <h1>{tr("Từ vựng Nhật – Việt")}</h1>
          <p className="mt-1 text-sm text-muted">{course.size.toLocaleString(tr.locale)} {tr("mục từ ·")} {totalLessons} {tr("bài")}</p>
        </div>
        <Form action="/bo-tu-vung" role="search" key={query} className="vocab-search">
          <input name="q" type="search" maxLength={100} defaultValue={query}
            aria-label={tr("Tìm từ trong tất cả các cấp")} placeholder={tr("Kanji, kana, nghĩa Việt, #STT")} />
          <button type="submit" aria-label={tr("Tìm từ")}><Search size={20} /></button>
        </Form>
        {!user && <Link className={buttonVariants({ variant: "soft", size: "small" })} href="/on-the">{tr("Ôn thẻ")}</Link>}
        {!user && <Link className={buttonVariants({ variant: "outline", size: "small", className: "vocab-login" })}
          href="/dang-nhap"><LogIn /> {tr("Đăng nhập")}</Link>}
      </div>
      {query ? <div className="mt-6"><SearchResults query={query} page={Number(params.trang)} /></div> : (
        <div className="vocab-layout">
          <CourseLesson key={storage + sectionLink(part)} owner={user?.id} unit={unit} section={part}
            units={course.contents} words={words} examples={words.map(t => examples[t.level]?.[t.id] ?? null)}
            initialStt={stt || null} next={next} storage={storage} />
        </div>
      )}
      {user && <MoreLessons user={user} />}
    </Frame>
  );
}

async function MoreLessons({ user }: { user: NonNullable<Awaited<ReturnType<typeof session>>> }) {
  const tr = await getI18n();
  const { data } = await user.db.rpc("list_word_sets", { filters: {} });
  if (!data || typeof data !== "object" || !("sets" in data) || !Array.isArray(data.sets) || !data.sets.length)
    return null;
  return <Link className={buttonVariants({ variant: "ghost", className: "mt-6" })} href="/bo-tu-vung/bo-sung">
    <BookOpen /> {tr("Bài bổ sung")}
  </Link>;
}
