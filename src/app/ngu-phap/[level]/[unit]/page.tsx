import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { profile, session } from "@/features/account/session";
import { preferences } from "@/features/study/model";
import { getAdjacentUnits, getUnitEntries, getUnitSummary } from "@/features/grammar/data";
import { parseGrammarLevel } from "@/features/grammar/model";
import { UnitView } from "@/features/grammar/unit-view";
import "@/features/grammar/grammar.css";

function parseUnitParam(raw: string) {
  if (!/^\d{1,2}$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : null;
}

export async function generateMetadata({ params }: { params: Promise<{ level: string; unit: string }> }) {
  const tr = await getI18n();
  const { level: rawLevel, unit: rawUnit } = await params;
  const level = parseGrammarLevel(rawLevel);
  const unitNum = parseUnitParam(rawUnit);
  const summary = level && unitNum ? getUnitSummary(level, unitNum) : null;
  if (!summary) return { title: tr("Ngữ pháp") };
  return {
    title: `${summary.level} Unit ${String(summary.unit).padStart(2, "0")} · ${summary.unit_title_vi}`,
    description: `${summary.count} ${tr("mẫu ngữ pháp")} JLPT ${summary.level} — ${summary.unit_title_vi}`,
  };
}

export default async function GrammarUnitPage({
  params,
}: {
  params: Promise<{ level: string; unit: string }>;
}) {
  const [{ level: rawLevel, unit: rawUnit }, user] = await Promise.all([params, session()]);
  const level = parseGrammarLevel(rawLevel);
  const unitNum = parseUnitParam(rawUnit);
  if (!level || !unitNum) notFound();

  const summary = getUnitSummary(level, unitNum);
  const entries = getUnitEntries(level, unitNum);
  if (!summary || !entries.length) notFound();

  const { prev, next } = getAdjacentUnits(level, unitNum);
  const goal = user ? await profile(user).catch(() => null) : null;
  const prefs = preferences.parse(goal ?? {});

  return (
    <Frame role={user?.role}>
      <UnitView
        unit={summary}
        entries={entries}
        prevUnit={prev}
        nextUnit={next}
        defaultFurigana={prefs.furigana}
        owner={user?.id}
      />
    </Frame>
  );
}
