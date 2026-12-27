import Link from "next/link";
import { ArrowRight, Check, Headphones } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { buttonVariants } from "@/components/ui/button";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { learner } from "@/features/study/repository";
import { catalog } from "@/features/study/model";
import { Start } from "@/features/study/catalog";
import { courseFor } from "@/features/listening/course";
import "@/features/listening/listening.css";

export const metadata = { title: "Lộ trình N3" };

export default async function Course() {
  const { role, db } = await learner();
  const { data, error } = await db.rpc("catalog");
  const rows = catalog.safeParse(data);
  const { groups, next, done, lessons } = courseFor(rows.data ?? []);
  return <Frame role={role}>
    <p className="kicker">Học theo chủ đề</p>
    <h1>Lộ trình N3</h1>
    {error || !rows.success ? <p role="alert">Chưa tải được lộ trình. Hãy thử tải lại trang.</p>
      : !lessons.length ? <p className="my-6">Chưa có bài N3 đã duyệt trong lộ trình.</p> :
    <>
      <div className="course-intro">
        <FujiBackdrop className="fuji-course-intro" />
        <div>
          <p className="mb-2 text-sm font-semibold text-accent">{done}/{lessons.length} bài đã hoàn thành</p>
          <h2>{next ? (next.active ? "Học tiếp" : "Bài tiếp theo") : "Bạn đã hoàn tất lộ trình"}</h2>
          {next && <a className="mt-1 inline-flex min-h-11 items-center gap-2 font-medium" href={"#" + next.lesson_id}>
            {next.title}<ArrowRight size={17} />
          </a>}
          <div className="flex gap-1.5 pt-2" aria-hidden="true">
            {lessons.map(l => <span key={l.lesson_id} className={"h-1.5 flex-1 rounded-full " +
              (l.completed ? "bg-success" : l.active ? "bg-accent" : "bg-line")} />)}
          </div>
        </div>
        <Link className={buttonVariants({variant:"ink"})} href="/luyen-tap?level=N3&group=listening">
          <Headphones />Làm bài nghe N3
        </Link>
      </div>
      <div className="course-path">
        {groups.map((g, i) => <section key={g.ja} className="course-stage">
          <div>
            <div className="mb-2 flex items-center gap-3 text-accent">
              <span lang="ja" className="stage-ja">{g.ja}</span>
              <span className="text-sm font-semibold">Chặng {i + 1}</span>
            </div>
            <h2>{g.name}</h2>
            <p className="mt-2 max-w-sm text-sm leading-6 text-muted">{g.goal}</p>
          </div>
          <div className="divide-y">
            {g.items.map(l => <article key={l.lesson_id} id={l.lesson_id} className="course-item">
              <div className="min-w-0 flex-1 basis-44">
                <h3 className="font-semibold">{l.title}</h3>
                <p className="mt-1 flex items-center gap-1 text-sm text-muted">
                  {l.completed && <Check size={16} className="text-success" />}
                  {l.active ? "Đang học" : l.completed ? "Đã hoàn thành" : "Chưa học"}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link className={buttonVariants({variant:"soft",size:"small"})}
                  aria-label={"Nghe và nhại · " + l.title} href={"/luyen-nghe/" + l.lesson_id}><Headphones />Nghe và nhại</Link>
                <Link prefetch={false} className={buttonVariants({ variant: "outline", size: "small" })}
                  aria-label={"Chép chính tả · " + l.title} href={"/luyen-nghe/" + l.lesson_id + "/chep-chinh-ta"}>Chép chính tả</Link>
                {l.active ? <Link className={buttonVariants()} href={"/luot-hoc/" + l.active}>Học tiếp</Link>
                  : <Start code={l.lesson_id} label={l.completed ? "Học lại" : "Bắt đầu"} />}
              </div>
            </article>)}
          </div>
        </section>)}
      </div>
    </>}
    <Link href="/bai-hoc" className="inline-flex min-h-11 items-center text-accent">Tất cả bài học</Link>
  </Frame>;
}
