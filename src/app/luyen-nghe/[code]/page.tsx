import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, ArrowRight } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { catalog } from "@/features/study/model";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { courseFor, isCourse } from "@/features/listening/course";
import { Studio } from "@/features/listening/studio";
import "@/features/listening/listening.css";

export const metadata = { title: "Luyện nghe và shadowing" };
export default async function Listening({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const { db, role, prefs, books } = await resources();
  if (!isCourse(code)) notFound();
  const { data, error } = await db.rpc("catalog");
  const rows = catalog.safeParse(data);
  if (!books || error || !rows.success) return <Frame role={role}>
    <p role="alert">Chưa tải được hội thoại. Vui lòng tải lại trang.</p>
    <Link href="/lo-trinh/n3">Về lộ trình N3</Link>
  </Frame>;
  const book = books.find(b => b.code === code);
  const { lessons } = courseFor(rows.data);
  const index = lessons.findIndex(l => l.lesson_id === code);
  if (!book || index < 0) notFound();
  const next = lessons[index + 1];
  return <Frame role={role}>
    <Link href={"/lo-trinh/n3#" + code} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted">
      <ChevronLeft size={16} /> Lộ trình N3
    </Link>
    <Workspace initial={prefs} eyebrow="Luyện nghe và shadowing" title={book.title}>
      <Studio key={code} code={code} version={lessons[index].revision} lines={book.lines} words={book.words} />
    </Workspace>
    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 font-medium text-accent">
      <Link className="inline-flex min-h-11 items-center" href={"/luyen-tap?level=N3&topic=" + encodeURIComponent(lessons[index].topic)}>Luyện câu hỏi chủ đề này</Link>
      {next && <Link className="inline-flex min-h-11 items-center gap-2" href={"/luyen-nghe/" + next.lesson_id}>
        {next.title}<ArrowRight size={18} />
      </Link>}
    </div>
  </Frame>;
}
