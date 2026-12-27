import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { JlptSetup } from "@/features/quiz/jlpt-setup";
import { ActivityTracker } from "@/features/study/activity-tracker";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("JLPT N5 rút gọn") };
}
export default async function JlptPage() {
  const tr = await getI18n();
  const user = await learner();
  const overview = await getPracticeOverview(user);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">{tr("Luyện tập theo nhóm câu hỏi")}</p>
      <h1 className="mb-6">{tr("JLPT N5 rút gọn")}</h1>
      {overview ? (
        <JlptSetup overview={overview} />
      ) : (
        <p role="alert">{tr("Chưa tải được dữ liệu JLPT N5. Hãy tải lại trang.")}</p>
      )}
    </Frame>
  );
}
