import { getI18n } from "@/i18n/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ArrowRight } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { catalog } from "@/features/study/model";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { courseFor, isCourse } from "@/features/listening/course";
import { Studio } from "@/features/listening/studio";
import { keyFor } from "@/features/listening/n3-keys";
import "@/features/listening/listening.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Luyện nghe và shadowing") };
}
export default async function Listening({ params, searchParams }: PageProps<"/luyen-nghe/[code]">) {
  const tr = await getI18n();
  const { code } = await params;
  const { db, role, prefs, books } = await resources();
  if (!isCourse(code)) notFound();
  const { data, error } = await db.rpc("catalog");
  const rows = catalog.safeParse(data);
  if (!books || error || !rows.success) return <Frame role={role}>
    <p role="alert">{tr("Chưa tải được hội thoại. Vui lòng tải lại trang.")}</p>
    <Link href="/lo-trinh/n3">{tr("Về lộ trình N3")}</Link>
  </Frame>;
  const book = books.find(b => b.code === code);
  const { lessons } = courseFor(rows.data);
  const index = lessons.findIndex(l => l.lesson_id === code);
  if (!book || index < 0) notFound();
  const next = lessons[index + 1];
  const { cau, ban } = await searchParams;
  const initial = book.lines.findIndex(l => l.id === cau);
  const revision = lessons[index].revision;
  const unavailable = cau !== undefined && (initial < 0 || (ban !== undefined && ban !== String(revision)));
  const patterns = book.lines.map(line => book.grammar.find(g => g.id === keyFor(line.ja).grammar) ?? null);
  return <Frame role={role}>
    <Link href={"/lo-trinh/n3#" + code} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted">
      <ChevronLeft size={16} /> {tr("Lộ trình N3")}
    </Link>
    <Workspace initial={prefs} eyebrow="Luyện nghe và shadowing" title={book.title}>
      {unavailable ? <p role="alert">{tr("Đoạn nghe đã lưu không còn khả dụng ở phiên bản này.")}</p> :
        <Studio key={code + revision + initial} code={code} version={revision} lines={book.lines}
          words={book.words} patterns={patterns} initial={Math.max(0, initial)} />}
    </Workspace>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 font-medium text-accent">
      <Link className="inline-flex min-h-11 items-center" href={"/luyen-tap?level=N3&topic=" + encodeURIComponent(lessons[index].topic)}>{tr("Luyện câu hỏi chủ đề này")}</Link>
      {next && <Link className="inline-flex min-h-11 items-center gap-2" href={"/luyen-nghe/" + next.lesson_id}>
        {next.title}<ArrowRight size={18} />
      </Link>}
    </div>
  </Frame>;
}
