import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { getMistakes } from "@/features/quiz/repository";
import { MistakeBook } from "@/features/mistakes/book";
import { ActivityTracker } from "@/features/study/activity-tracker";

export const metadata = { title: "Sổ lỗi" };
export default async function MistakesPage() {
  const user = await learner();
  const data = await getMistakes(user);
  return (
    <Frame role={user.role}>
      <ActivityTracker />
      <p className="kicker">Ghi nhận và khắc phục</p>
      <h1 className="mb-6">Sổ lỗi</h1>
      {data ? (
        <MistakeBook initial={data} />
      ) : (
        <p role="alert">Chưa tải được sổ lỗi. Hãy tải lại trang.</p>
      )}
    </Frame>
  );
}
