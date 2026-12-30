import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { getI18n } from "@/i18n/server";
import { isSession } from "@/features/jlpt/session/cache";
import { Notebook } from "@/features/jlpt/review/notebook";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Sổ lỗi thi thử N3") };
}

export default async function NotebookPage({ searchParams }: { searchParams: Promise<{ ky?: string }> }) {
  const user = await requireAccount();
  const { ky } = await searchParams;
  const period = isSession(ky) ? ky : "";
  return <Frame role={user.role}><Notebook key={user.id + period} owner={user.id} period={period}/></Frame>;
}
