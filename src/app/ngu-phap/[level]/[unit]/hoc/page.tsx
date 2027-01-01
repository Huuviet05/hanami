import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { profile, session } from "@/features/account/session";
import { preferences } from "@/features/study/model";
import { getAdjacentUnits, getUnitEntries, getUnitSummary } from "@/features/grammar/data";
import { parseGrammarLevel } from "@/features/grammar/model";
import { FocusView } from "@/features/grammar/focus-view";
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
  if (!summary) return { title: tr("Học tập trung") };
  return {
    title: `${tr("Học tập trung")} · ${summary.level} Unit ${String(summary.unit).padStart(2, "0")}`,
  };
}

export default async function GrammarFocusPage({
  params,
  searchParams,
}: {
  params: Promise<{ level: string; unit: string }>;
  searchParams: Promise<{ id?: string; chedo?: string }>;
}) {
  const [{ level: rawLevel, unit: rawUnit }, query, user] = await Promise.all([params, searchParams, session()]);
  const level = parseGrammarLevel(rawLevel);
  const unitNum = parseUnitParam(rawUnit);
  if (!level || !unitNum) notFound();

  const summary = getUnitSummary(level, unitNum);
  const entries = getUnitEntries(level, unitNum);
  if (!summary || !entries.length) notFound();

  const { next } = getAdjacentUnits(level, unitNum);
  const goal = user ? await profile(user).catch(() => null) : null;
  const prefs = preferences.parse(goal ?? {});

  const initialId = typeof query.id === "string" ? query.id : undefined;
  const initialMode = query.chedo === "chua-nho" ? "chua-nho" : undefined;

  return (
    <Frame role={user?.role}>
      <FocusView
        unit={summary}
        entries={entries}
        nextUnit={next}
        initialId={initialId}
        initialMode={initialMode}
        defaultFurigana={prefs.furigana}
        owner={user?.id}
      />
    </Frame>
  );
}
