import { Dashboard } from "@/features/dashboard/dashboard";
import { getLesson } from "@/features/lesson/repository";
import { Preview } from "@/features/shell/preview";
import { session } from "@/features/account/session";
import { AccountHome } from "@/features/account/home";
import { redirect } from "next/navigation";
import { previewEnabled } from "@/features/shell/preview-enabled";

export default async function Home() {
  const user = await session();
  if (user) return <AccountHome user={user} />;
  if (!previewEnabled()) redirect("/bo-tu-vung");
  const { title, level, passMark, word } = getLesson();
  return (
    <Preview>
      <Dashboard title={title} level={level} passMark={passMark} example={word.example} />
    </Preview>
  );
}
