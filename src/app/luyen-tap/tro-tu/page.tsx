import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getPracticeOverview } from "@/features/quiz/repository";
import { PracticeSetup } from "@/features/quiz/setup";
import type { JlptLevel } from "@/features/quiz/model";

export const metadata = { title: "Bài tập trợ từ" };
export default async function ParticlePracticePage() {
  const user = await learner();
  const overview = await getPracticeOverview(user);
  const { data: prof } = await user.db.from("profiles").select("timezone").eq("user_id", user.id).maybeSingle();
  return (
    <Frame role={user.role}>
      <p className="kicker">Ngữ pháp ứng dụng</p>
      <h1 className="mb-6">Bài tập trợ từ</h1>
      {overview ? (
        <PracticeSetup
          overview={overview}
          defaultLevel={user.target as JlptLevel}
          timezone={prof?.timezone ?? "Asia/Ho_Chi_Minh"}
          mode="particle"
        />
      ) : (
        <p role="alert">Chưa tải được bài tập trợ từ. Hãy tải lại trang.</p>
      )}
    </Frame>
  );
}
