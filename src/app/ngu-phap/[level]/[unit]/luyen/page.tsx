import { notFound } from "next/navigation";
import { Frame } from "@/features/account/frame";
import { profile, session } from "@/features/account/session";
import { preferences } from "@/features/study/model";
import { getUnitEntries, getUnitSummary } from "@/features/grammar/data";
import { parseGrammarLevel } from "@/features/grammar/model";
import { makePrompt, makeWritingPrompt } from "@/features/grammar/annotations";
import { SentencePractice } from "@/features/grammar/sentence-practice";
import { getI18n } from "@/i18n/server";
import "@/features/grammar/grammar.css";

export async function generateMetadata() {
  const tr = await getI18n();
  return { title: tr("Luyện đặt câu") };
}

export default async function PracticePage({ params, searchParams }: {
  params: Promise<{ level: string; unit: string }>;
  searchParams: Promise<{ id?: string | string[]; mode?: string | string[] }>;
}) {
  const [raw, query, user] = await Promise.all([params, searchParams, session()]);
  const level = parseGrammarLevel(raw.level);
  if (!level || !/^\d{1,2}$/.test(raw.unit)) notFound();
  const unit = getUnitSummary(level, Number(raw.unit));
  if (!unit) notFound();
  const entries = getUnitEntries(level, unit.unit);
  const writing = query.mode === "viet";
  const initialId = typeof query.id === "string" && unit.ids.includes(query.id) ? query.id : undefined;
  const prefs = preferences.parse(user ? await profile(user).catch(() => ({})) ?? {} : {});
  return (
    <Frame role={user?.role}>
      <SentencePractice key={[unit.key, initialId, writing, user?.id].join(":")}
        unit={unit} owner={user?.id} prompts={writing ? entries.map(makeWritingPrompt) : entries.map(makePrompt)}
        initialId={initialId} defaultFurigana={prefs.furigana} />
    </Frame>
  );
}
