import { Frame } from "@/features/account/frame";
import { learner } from "@/features/study/repository";
import { list } from "@/features/private-library/repository";
import { loadCatalog } from "@/features/private-library/sharing-server";
import { Shelf } from "@/features/private-library/shelf";
import "@/features/private-library/library.css";

export const metadata = { title: "Thư viện cá nhân" };
export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const { folder } = await searchParams;
  const user = await learner();
  const [sources, catalog] = await Promise.all([list(user).catch(() => null), loadCatalog(user).catch(() => null)]);
  return (
    <Frame role={user.role}>
      {sources && catalog ? (
        <Shelf key={folder ?? "home"} sources={sources} data={catalog} folder={folder} />
      ) : (
        <p role="alert">Chưa tải được thư viện. Vui lòng thử lại.</p>
      )}
    </Frame>
  );
}
