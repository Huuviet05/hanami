import { Frame } from "@/features/account/frame";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { Dictionary } from "@/features/study/word";
export const metadata = { title: "Tra từ" };
export default async function Words() {
  const { role, prefs, books } = await resources();
  return (
    <Frame role={role}>
      <Workspace initial={prefs} title="Tra từ" eyebrow="Nhật – Việt">
        {books ? <Dictionary books={books} /> : <p role="alert">Chưa tải được từ vựng. Hãy tải lại trang.</p>}
      </Workspace>
    </Frame>
  );
}
