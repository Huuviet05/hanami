import { getI18n } from "@/i18n/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getQuizAttempt } from "@/features/quiz/repository";
import { QuizSession } from "@/features/quiz/session";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Làm bài luyện tập") };
}
export default async function QuizAttemptPage({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getI18n();
  const { id } = await params;
  const user = await learner();
  if (!z.uuid().safeParse(id).success) notFound();
  const attempt = await getQuizAttempt(user, id);
  if (!attempt.error && attempt.data === null) notFound();
  if (attempt.error || !attempt.data) {
    return (
      <Frame role={user.role}>
        <h1>{tr("Chưa thể tải lượt làm bài")}</h1>
        <p className="mt-2 text-muted">{tr("Hãy tải lại trang sau ít phút.")}</p>
      </Frame>
    );
  }
  return (
    <Frame role={user.role}>
      <QuizSession initial={attempt.data} prefs={user.prefs} />
    </Frame>
  );
}
