import "server-only";
import { course } from "@/features/word-sets/course-data";
import { getLibrary } from "@/features/cards/repository";
import type { session } from "@/features/account/session";
import { coursePools, personalPool } from "./pool";
import type { Source } from "./model";

type Member = Awaited<ReturnType<typeof session>>;
const catalog = coursePools(course);

export function publicUnits() {
  return [...catalog.units.values()].map(entry => entry.source).filter(source => source.choices >= 3);
}

export function publicUnit(id: string) {
  return catalog.units.get(id);
}

export async function sources(user: Member) {
  const listed: Source[] = [];
  const library = user ? await getLibrary(user) : null;
  if (library) for (const deck of library.decks) {
    if (deck.archived) continue;
    const entry = personalPool(library, deck.id, catalog.lookup);
    if (entry) listed.push(entry.source);
  }
  for (const { source } of catalog.units.values()) listed.push(source);
  return { listed, unavailable: !!user && !library };
}

export async function loadPool(user: Member, id: string) {
  const unit = catalog.units.get(id);
  if (unit) return unit.pool;
  if (!user) return;
  const library = await getLibrary(user);
  if (library) return personalPool(library, id, catalog.lookup)?.pool;
}
