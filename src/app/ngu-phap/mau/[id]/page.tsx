import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import { Frame } from "@/features/account/frame";
import { profile, session } from "@/features/account/session";
import { library, preferences } from "@/features/study/model";
import {
  findRelatedLessons,
  getAdjacentEntries,
  getGrammarEntry,
  getUnitEntries,
  getUnitSummary,
} from "@/features/grammar/data";
import { GrammarDetailView } from "@/features/grammar/detail-view";
import "@/features/grammar/grammar.css";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getI18n();
  const { id } = await params;
  const entry = getGrammarEntry(decodeURIComponent(id));
  if (!entry) return { title: tr("Ngữ pháp") };
  return {
    title: `${entry.structure} (${entry.level}) · ${tr("Ngữ pháp")}`,
    description: `${entry.meaning_vi} — ${entry.example_ja}`,
  };
}

export default async function GrammarDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id: rawId }, user] = await Promise.all([params, session()]);
  const entry = getGrammarEntry(decodeURIComponent(rawId));
  if (!entry) notFound();

  const unit = getUnitSummary(entry.level, entry.unit);
  const siblings = getUnitEntries(entry.level, entry.unit);
  if (!unit) notFound();
  const { prev, next } = getAdjacentEntries(entry.id);

  let prefs = preferences.parse({});
  let relatedLessons: ReturnType<typeof findRelatedLessons> = [];

  if (user) {
    const [goal, refRes] = await Promise.all([
      profile(user).catch(() => null),
      user.db.rpc("references_for_study"),
    ]);
    if (goal) prefs = preferences.parse(goal);
    const parsedBooks = library.safeParse(refRes.data);
    if (!refRes.error && parsedBooks.success) {
      relatedLessons = findRelatedLessons(entry, parsedBooks.data);
    }
  }

  return (
    <Frame role={user?.role}>
      <GrammarDetailView
        entry={entry}
        unit={unit}
        siblings={siblings}
        prevEntry={prev}
        nextEntry={next}
        relatedLessons={relatedLessons}
        defaultFurigana={prefs.furigana}
        owner={user?.id}
      />
    </Frame>
  );
}
