import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ProgressProvider } from "@/features/progress/store";
import { getLesson, reviewCards } from "@/features/lesson/repository";
import { Shell } from "./shell";
import { session } from "@/features/account/session";
import { previewEnabled } from "./preview-enabled";

export async function Preview({ children }: { children: React.ReactNode }) {
  if (await session()) redirect("/");
  if (!previewEnabled()) redirect("/dang-nhap");
  const compact = (await cookies()).get("hanami-compact")?.value === "1";
  const { id, revision, word } = getLesson();
  return (
    <ProgressProvider
      storageKey={`hanami-preview:${id}:v${revision}`}
      ids={reviewCards.map((card) => card.id)}
      wordId={word.id}
    >
      <Shell initialCompact={compact}>{children}</Shell>
    </ProgressProvider>
  );
}
