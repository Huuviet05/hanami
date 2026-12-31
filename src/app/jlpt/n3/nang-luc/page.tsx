import { Frame } from "@/features/account/frame";
import { requireAccount } from "@/features/account/session";
import { Coach } from "@/features/jlpt/coach/coach";
import { isKind } from "@/features/jlpt/coach/plan";
import { getI18n } from "@/i18n/server";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title:tr("Năng lực N3") };
}

export default async function Page({ searchParams }: PageProps<"/jlpt/n3/nang-luc">) {
  const user=await requireAccount();
  const {dang,luot}=await searchParams;
  return <Frame role={user.role}><Coach key={user.id} owner={user.id}
    kind={isKind(dang) ? dang : undefined} source={typeof luot==="string" ? luot : undefined}/></Frame>;
}
