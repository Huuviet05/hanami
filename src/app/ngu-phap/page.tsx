import { Suspense } from "react";
import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { profile, session } from "@/features/account/session";
import { library, preferences } from "@/features/study/model";
import { Workspace } from "@/features/study/workspace";
import { Grammar } from "@/features/study/grammar";
import { Start } from "@/features/study/catalog";
import { grammarCatalog } from "@/features/grammar/data";
import { parseGrammarLevel } from "@/features/grammar/model";
import { GrammarOverview, type LessonPatternSummary } from "@/features/grammar/overview";
import "@/features/grammar/grammar.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return {
    title: tr("Ngữ pháp JLPT N5–N1"),
    description: tr("Học đầy đủ 632 mẫu ngữ pháp JLPT N5–N1 theo 53 Unit, tra cứu thông minh và theo dõi tiến độ."),
  };
}

export default async function Patterns({ searchParams }: { searchParams: Promise<{ mau?: string }> }) {
  const tr = await getI18n();
  const [params, user] = await Promise.all([searchParams, session()]);

  let defaultLevel = parseGrammarLevel("N5")!;
  let prefs = preferences.parse({});
  let books: ReturnType<typeof library.parse> | null = null;
  let lessonsAvailable = false;

  if (user) {
    const [goal, refRes] = await Promise.all([
      profile(user).catch(() => null),
      user.db.rpc("references_for_study"),
    ]);
    if (goal) {
      prefs = preferences.parse(goal);
      const parsedTarget = parseGrammarLevel(goal.target_level === "beginner" ? "N5" : goal.target_level);
      if (parsedTarget) defaultLevel = parsedTarget;
    }
    const parsedBooks = library.safeParse(refRes.data);
    if (!refRes.error && parsedBooks.success) {
      books = parsedBooks.data;
      lessonsAvailable = true;
    }
  }

  const allLessonPatterns = books?.flatMap((b) => b.grammar.map((item) => ({ item }))) ?? [];
  const currentLessonPattern = params.mau ? allLessonPatterns.find((p) => p.item.id === params.mau) : undefined;

  // Preserve 100% legacy lesson grammar detail route `/ngu-phap?mau=<lesson_grammar_id>`
  if (user && currentLessonPattern && books) {
    return (
      <Frame role={user.role}>
        <Workspace initial={prefs} title={tr("Ngữ pháp")} eyebrow="Mẫu câu theo bài học">
          <Link href="/ngu-phap?tab=bai-hoc" className="inline-flex min-h-11 items-center text-accent hover:underline">
            {tr("Tất cả mẫu câu")}
          </Link>
          <Grammar {...currentLessonPattern} />
          <h2 className="mt-7 mb-4">{tr("Bài sử dụng mẫu này")}</h2>
          {books
            .filter((b) =>
              b.grammar.some((g) => g.id === params.mau || g.pattern === currentLessonPattern.item.pattern),
            )
            .map((b) => (
              <div key={b.code} className="flex flex-wrap items-center justify-between gap-3 border-t py-4">
                <b>{b.title}</b>
                <Start code={b.code} label={tr("Mở bài")} />
              </div>
            ))}
        </Workspace>
      </Frame>
    );
  }

  const uniqueLessonPatterns: LessonPatternSummary[] = allLessonPatterns
    .filter((p, i) => allLessonPatterns.findIndex((g) => g.item.id === p.item.id) === i)
    .map(({ item }) => ({
      id: item.id,
      pattern: item.pattern,
      explanation_vi: item.explanation_vi,
    }));

  return (
    <Frame role={user?.role}>
      <Suspense fallback={<div className="hanami-skeleton h-96 rounded-2xl" />}>
        <GrammarOverview
          key={user?.id ?? "guest"}
          levels={grammarCatalog.levels}
          previews={grammarCatalog.levels.map(({ units }) =>
            grammarCatalog.entriesByUnit.get(units[0]!.key)![0]!,
          )}
          defaultLevel={defaultLevel}
          lessonPatterns={uniqueLessonPatterns}
          lessonsAvailable={lessonsAvailable}
          owner={user?.id}
          signedIn={Boolean(user)}
        />
      </Suspense>
    </Frame>
  );
}
