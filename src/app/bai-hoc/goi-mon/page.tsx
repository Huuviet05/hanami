import { getLesson } from "@/features/lesson/repository";
import { LessonReader } from "@/features/lesson/reader";
import { Preview } from "@/features/shell/preview";

export const metadata = { title: getLesson().title };

export default async function LessonPage({ searchParams }: { searchParams: Promise<{ buoc?: string }> }) {
  const { buoc } = await searchParams;
  const initial = typeof buoc === "string" && /^[0-3]$/.test(buoc) ? Number(buoc) : undefined;
  return (
    <Preview>
      <LessonReader lesson={getLesson()} initial={initial} key={initial ?? "resume"} />
    </Preview>
  );
}
