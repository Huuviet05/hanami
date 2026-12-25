import { Frame } from "@/features/account/frame";
import { Workspace } from "@/features/study/workspace";
import { resources } from "@/features/study/repository";
import { Kana } from "@/features/study/kana";
export const metadata = { title: "Bảng chữ" };
export default async function Alphabet({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { role, prefs, books } = await resources();
  const { tab } = await searchParams;
  return (
    <Frame role={role}>
      <Workspace initial={prefs} title="Bảng chữ" eyebrow="Hiragana và Katakana">
        {!books && <p role="alert">Không tải được ví dụ.</p>}
        <Kana words={books?.flatMap((b) => b.words) ?? []} initialTab={tab === "luyen" ? "practice" : "chart"} />
      </Workspace>
    </Frame>
  );
}
