import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { JlptSetup } from "@/features/quiz/jlpt-setup";
import { ActivityTracker } from "@/features/study/activity-tracker";

export const metadata = { title: "JLPT N5 rút gọn" };
export default async function JlptPage() {
  const user = await learner();
  const overview = await getPracticeOverview(user);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">Luyện tập theo nhóm câu hỏi</p>
      <h1 className="mb-6">JLPT N5 rút gọn</h1>
      {overview ? (
        <JlptSetup overview={overview} />
      ) : (
        <p role="alert">Chưa tải được dữ liệu JLPT N5. Hãy tải lại trang.</p>
      )}
    </Frame>
  );
}
