import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { Visitor } from "@/features/private-library/visitor";
import "@/features/private-library/library.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return {
    title: tr("Học liệu được chia sẻ"),
    robots: { index: false, follow: false },
    referrer: "strict-origin-when-cross-origin" as const,
  };
}
export default function SharedPage() {
  return (
    <Frame>
      <Visitor />
    </Frame>
  );
}
