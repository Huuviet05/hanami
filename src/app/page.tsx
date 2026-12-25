import { Dashboard } from "@/features/dashboard/dashboard";
import { getLesson } from "@/features/lesson/repository";
import { Preview } from "@/features/shell/preview";
import { session } from "@/features/account/session";
import { AccountHome } from "@/features/account/home";

export default async function Home() {
  const user = await session();
  if (user) return <AccountHome user={user} />;
  const { title, level, passMark, word } = getLesson();
  return (
    <Preview>
      <Dashboard title={title} level={level} passMark={passMark} example={word.example} />
    </Preview>
  );
}
