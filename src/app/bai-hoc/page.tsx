import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { Catalog } from "@/features/study/catalog";
import { catalog } from "@/features/study/model";
export const metadata = { title: "Bài học" };
export default async function Lessons() {
  const { role, db, target } = await learner();
  const { data, error } = await db.rpc("catalog");
  const items = catalog.safeParse(data);
  return (
    <Frame role={role}>
      <p className="kicker">Lộ trình JLPT</p>
      <h1 className="mb-7">Bài học</h1>
      {!error && items.success ? (
        <Catalog items={items.data} target={target} />
      ) : (
        <p role="alert">Chưa tải được bài học. Hãy tải lại trang.</p>
      )}
    </Frame>
  );
}
