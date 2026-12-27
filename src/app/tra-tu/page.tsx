import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { Dictionary } from "@/features/study/word";
export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Tra từ") };
}
export default async function Words() {
  const tr = await getI18n();
  const { role, prefs, books } = await resources();
  return (
    <Frame role={role}>
      <Workspace initial={prefs} title={tr("Tra từ")} eyebrow="Nhật – Việt">
        {books ? <Dictionary books={books} /> : <p role="alert">{tr("Chưa tải được từ vựng. Hãy tải lại trang.")}</p>}
      </Workspace>
    </Frame>
  );
}
