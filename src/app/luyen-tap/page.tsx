import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { PracticeSetup } from "@/features/quiz/setup";
import { ActivityTracker } from "@/features/study/activity-tracker";
import type { JlptLevel } from "@/features/quiz/model";

export const metadata = { title: "Luyện tập" };
export default async function PracticePage() {
  const user = await learner();
  const overview = await getPracticeOverview(user);
  const { data: prof } = await user.db.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle();
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">Làm bài và kiểm tra</p>
      <h1 className="mb-6">Luyện tập</h1>
      {overview ? (
        <PracticeSetup
          overview={overview}
          defaultLevel={user.target as JlptLevel}
          timezone={prof?.timezone ?? "Asia/Ho_Chi_Minh"}
          mode="quick"
        />
      ) : (
        <p role="alert">Chưa tải được ngân hàng câu hỏi. Hãy tải lại trang.</p>
      )}
    </Frame>
  );
}
