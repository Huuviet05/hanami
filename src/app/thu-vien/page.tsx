import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { list } from "@/features/private-library/repository";
import { Shelf } from "@/features/private-library/shelf";
import "@/features/private-library/library.css";

export const metadata = { title: "Thư viện cá nhân" };
export default async function LibraryPage() {
  const user = await learner();
  const sources = await list(user).catch(() => null);
  return (
    <Frame role={user.role}>
      {sources ? <Shelf sources={sources} /> : <p role="alert">Chưa tải được thư viện. Vui lòng thử lại.</p>}
    </Frame>
  );
}
