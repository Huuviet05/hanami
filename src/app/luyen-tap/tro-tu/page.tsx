import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { PracticeSetup } from "@/features/quiz/setup";
import type { JlptLevel } from "@/features/quiz/model";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Bài tập trợ từ") };
}
export default async function ParticlePracticePage() {
  const tr = await getI18n();
  const user = await learner();
  const overview = await getPracticeOverview(user);
  const { data: prof } = await user.db.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle();
  return (
    <Frame role={user.role}>
      <p className="kicker">{tr("Ngữ pháp ứng dụng")}</p>
      <h1 className="mb-6">{tr("Bài tập trợ từ")}</h1>
      {overview ? (
        <PracticeSetup
          overview={overview}
          defaultLevel={user.target as JlptLevel}
          timezone={prof?.timezone ?? "Asia/Ho_Chi_Minh"}
          mode="particle"
        />
      ) : (
        <p role="alert">{tr("Chưa tải được bài tập trợ từ. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
