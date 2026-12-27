import { getI18n } from "@/i18n/server";
import { z } from "zod";
import { getDeck } from "@/features/lesson/repository";
import { Review } from "@/features/review/review";
import { Preview } from "@/features/shell/preview";
import { Frame } from "@/features/account/frame";
import { session } from "@/features/account/session";
import { learner } from "@/features/study/repository";
import { Practice } from "@/features/cards/practice";
import { practiceSet } from "@/features/cards/plan";
import { getLibrary, getQueue, getOverview } from "@/features/cards/repository";
import { StudyCards } from "@/features/cards/session";

import { previewEnabled } from "@/features/shell/preview-enabled";
import { notFound } from "next/navigation";
import { DeckTree } from "@/features/cards/deck-tree";
import { curriculum, type CourseBranch } from "@/features/cards/tree";
import { course } from "@/features/word-sets/course-data";
import { CourseLesson } from "@/features/word-sets/course-lesson";
import { GuestCourseImport } from "@/features/word-sets/guest-course-import";
import { sectionsFor } from "@/features/word-sets/sections";
import { N1 } from "@/features/word-sets/examples/n1";
import { N2 } from "@/features/word-sets/examples/n2";
import { N3 } from "@/features/word-sets/examples/n3";
import { N4 } from "@/features/word-sets/examples/n4";
import { N5 } from "@/features/word-sets/examples/n5";
import "../bo-tu-vung/course.css";
import "./tree.css";

const examples = { N1, N2, N3, N4, N5 };
const levels: CourseBranch[] = curriculum(course.contents);
export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Ôn thẻ") };
}

export default async function ReviewPage({ searchParams }: PageProps<"/on-the">) {
  const tr = await getI18n();
  const [user, params] = await Promise.all([session(), searchParams]);
  const { practice, forgotten, tag, deck: requestedDeck, cap, bai, phan, all } = params;
  const storage = "hanami:vocab:v1:" + (user?.id ?? "guest");
  const sync = user && <GuestCourseImport key={user.id} owner={user.id} onCourse />;
  if (cap !== undefined) {
    const level = levels.find((b) => b.level === cap);
    const unit = level?.children?.find((b) => String(b.unit) === bai);
    const part = unit?.children?.find((b) => String(b.part) === phan);
    const scope = phan !== undefined ? part : bai !== undefined ? unit : level;
    if (!scope || !level) notFound();
    const units = course.contents.filter((u) => u.level === cap && (!unit || u.unit === unit.unit));
    const words = units.flatMap((u) => course.wordsFor(u)).filter((w) => w.stt >= scope.from && w.stt <= scope.to);
    const section = { ...sectionsFor(units[0])[0], from: scope.from, to: scope.to };
    const title = [level.name, unit?.name, part?.name].filter(Boolean).map(name => tr.section(name!)).join(" · ");
    return (
      <Frame role={user?.role}>
        {sync}
        <div className="mx-auto max-w-5xl">
          <CourseLesson
            key={storage + scope.id}
            owner={user?.id}
            branch={title}
            unit={units[0]}
            units={units}
            words={words}
            section={section}
            storage={storage}
            initialStt={null}
            examples={words.map((t) => examples[t.level][t.id] ?? null)}
          />
        </div>
      </Frame>
    );
  }
  if (requestedDeck !== undefined || all === "1" || typeof practice === "string") {
    const user = await learner();
    if (typeof practice === "string") {
      const data = await getLibrary(user);
      return (
        <Frame role={user.role}>
          {data ? (
            <Practice
              key={practice + String(forgotten) + String(tag)}
              cards={practiceSet(data, practice, forgotten === "1", typeof tag === "string" ? tag : undefined)}
            />
          ) : (
            <p role="alert">{tr("Chưa tải được thẻ. Hãy thử lại.")}</p>
          )}
        </Frame>
      );
    }
    const deckId = z.uuid().safeParse(requestedDeck).data;
    const batch = requestedDeck !== undefined && !deckId ? null : await getQueue(user, 1, deckId);
    return (
      <Frame role={user.role}>
        {batch ? (
          <StudyCards initial={batch} key={deckId ?? "all"} deckId={deckId} />
        ) : (
          <p role="alert">{tr("Chưa tải được thẻ ôn. Hãy tải lại trang.")}</p>
        )}
      </Frame>
    );
  }
  if (user || !previewEnabled()) {
    const data = user ? await getOverview(user) : null;
    return (
      <Frame role={user?.role}>
        {sync}
        <DeckTree key={storage} data={data} owner={user?.id} units={course.contents} storage={storage} />
      </Frame>
    );
  }
  const deck = getDeck();
  return (
    <Preview>
      <Review cards={deck.map(({ id, word }) => ({ id, word }))} savedId={deck.at(-1)!.id} />
    </Preview>
  );
}
