import Link from "next/link";
import { ChevronRight, PenLine } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { Frame } from "@/features/account/frame";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { Grammar } from "@/features/study/grammar";
import { Start } from "@/features/study/catalog";
export const metadata = { title: "Ngữ pháp" };
export default async function Patterns({ searchParams }: { searchParams: Promise<{ mau?: string }> }) {
  const { role, prefs, books } = await resources();
  const { mau } = await searchParams;
  const patterns = books?.flatMap((b) => b.grammar.map((item) => ({ item }))) ?? [];
  const current = patterns.find((p) => p.item.id === mau);
  return (
    <Frame role={role}>
      <Workspace initial={prefs} title="Ngữ pháp" eyebrow="Mẫu câu theo bài học">
        <div className="mb-5 flex flex-wrap gap-2">
          <Link href="/luyen-tap/tro-tu" className={buttonVariants({ variant: "soft", size: "small" })}>
            <PenLine />
            Bài tập trợ từ
          </Link>
        </div>
        {!books ? (
          <p role="alert">Chưa tải được ngữ pháp.</p>
        ) : current ? (
          <>
            <Link href="/ngu-phap" className="inline-flex min-h-11 text-accent">
              Tất cả mẫu câu
            </Link>
            <Grammar {...current} />
            <h2 className="mt-7 mb-4">Bài sử dụng mẫu này</h2>
            {books
              .filter((b) => b.grammar.some((g) => g.id === mau || g.pattern === current.item.pattern))
              .map((b) => (
                <div key={b.code} className="flex flex-wrap items-center justify-between gap-3 border-t py-4">
                  <b>{b.title}</b>
                  <Start code={b.code} label="Mở bài" />
                </div>
              ))}
          </>
        ) : patterns.length ? (
          patterns
            .filter((p, i) => patterns.findIndex((g) => g.item.id === p.item.id) === i)
            .map(({ item }) => (
              <Link
                className="flex items-center justify-between gap-3 border-t py-5 hover:text-accent"
                key={item.id}
                href={"/ngu-phap?mau=" + item.id}
              >
                <div>
                  <b lang="ja">{item.pattern}</b>
                  <p className="text-sm text-muted">{item.explanation_vi}</p>
                </div>
                <ChevronRight />
              </Link>
            ))
        ) : (
          <p>Chưa có mẫu ngữ pháp đã xuất bản.</p>
        )}
      </Workspace>
    </Frame>
  );
}
