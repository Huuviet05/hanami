import { getI18n } from "@/i18n/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Frame } from "@/features/account/frame";
import { Workspace } from "@/features/study/workspace";
import { practiceSource } from "@/features/listening/dictation";
import { Dictation } from "@/features/listening/dictation-view";
import "@/features/listening/listening.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Nghe chép chính tả") };
}

export default async function DictationPage({ params, searchParams }: PageProps<"/luyen-nghe/[code]/chep-chinh-ta">) {
  const tr = await getI18n();
  const { code } = await params;
  const source = await practiceSource(code);
  if (!source) notFound();
  const { role, prefs, revision, title, lines } = source;
  const line = (await searchParams).cau;
  const initial = Math.max(0, lines.findIndex(l => l.id === line));
  return <Frame role={role}>
    <div className="mx-auto max-w-3xl">
      <Link prefetch={false} href={"/luyen-nghe/" + code} className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm text-muted">
        <ChevronLeft size={16} /> {tr("Nghe và nhại")}
      </Link>
      <Workspace initial={prefs} title={title} eyebrow="Nghe chép chính tả">
        <Dictation key={code + revision + initial} code={code} revision={revision} initial={initial} lines={lines} />
      </Workspace>
    </div>
  </Frame>;
}
