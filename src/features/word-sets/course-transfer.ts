import { readProgress, type Progress } from "./course-review";
import { syncCommand, syncResult, type SyncCommand } from "./course-sync";

export const guestStorage = "hanami:vocab:v1:guest";
export const importedKey = guestStorage + ":imported";
export const importEvent = "hanami:course-imported";

export function legacy(owner: string, storage: string): SyncCommand {
  try {
    const cards = readProgress(localStorage.getItem(storage + ":fsrs"));
    const last = localStorage.getItem(storage);
    if (last || Object.keys(cards).length) {
      const parsed = syncCommand.safeParse({ action: "import", owner, since: 0, cards, last });
      if (parsed.success) return parsed.data;
    }
  } catch { /* Local storage is optional for a signed-in learner. */ }
  return { owner, action: "read", since: 0 };
}

export async function send(cmd: SyncCommand) {
  const response = await fetch("/api/v1/course-progress", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cmd),
    cache: "no-store", signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401 || response.status === 403) throw new Error("expired");
  if (!response.ok) throw new Error("sync");
  return syncResult.parse(await response.json());
}

type GuestCopy = { cards: Progress; last: string | null };
type Receipt = { reviews: Record<string, string>; last: string | null };
type Claims = Record<string, { owner: string; stamp: string }>;
const claimsKey = guestStorage + ":claims";

function receipt(): Receipt {
  const saved = localStorage.getItem(importedKey);
  return saved ? JSON.parse(saved) : { reviews: {}, last: null };
}

// Bind an unconfirmed submission to its first account. A failed response must
// not let another account on the same browser receive that batch on login.
async function transfer(owner: string, onStart: () => void) {
  const cards = readProgress(localStorage.getItem(guestStorage + ":fsrs"));
  const position = localStorage.getItem(guestStorage);
  if (!position && !Object.keys(cards).length) return null;
  const imported = receipt();
  const claims: Claims = JSON.parse(localStorage.getItem(claimsKey) ?? "{}");
  const claim = (id: string, stamp: string) => {
    const existing = claims[id];
    if (existing?.stamp === stamp && existing.owner !== owner) return false;
    claims[id] = { owner, stamp };
    return true;
  };
  const pending = Object.fromEntries(Object.entries(cards).filter(([id, card]) =>
    imported.reviews[id] !== card.schedule.last_review && claim(id, card.schedule.last_review)));
  const last = position && position !== imported.last && claim("@", position) ? position : null;
  const ids = Object.keys(pending);
  if (!ids.length && !last) return null;

  const cmd = guestCommand(owner, { cards: pending, last });
  localStorage.setItem(claimsKey, JSON.stringify(claims));
  onStart();
  const result = await send(cmd);
  const received = new Set(result.changes.map(row => row.id));
  if (ids.some(id => !received.has(id))) throw Error("incomplete");

  // Record acknowledgements separately. Keep the original guest schedule intact.
  const confirmed = receipt();
  const remaining: Claims = JSON.parse(localStorage.getItem(claimsKey) ?? "{}");
  for (const id of ids) {
    confirmed.reviews[id] = pending[id].schedule.last_review;
    delete remaining[id];
  }
  if (last) {
    confirmed.last = last;
    delete remaining["@"];
  }
  localStorage.setItem(importedKey, JSON.stringify(confirmed));
  if (Object.keys(remaining).length) localStorage.setItem(claimsKey, JSON.stringify(remaining));
  else localStorage.removeItem(claimsKey);
  window.dispatchEvent(new Event(importEvent));
  return result;
}

export function importGuestCourse(owner: string, onStart: () => void) {
  const run = () => transfer(owner, onStart);
  return navigator.locks ? navigator.locks.request(claimsKey, run) : run();
}

function guestCommand(owner: string, copy: GuestCopy): SyncCommand {
  // Account data left by earlier versions takes precedence over guest data.
  // The database only adds missing IDs, including when a request is retried.
  const key = "hanami:vocab:v1:" + owner;
  const personal = readProgress(localStorage.getItem(key + ":fsrs"));
  return syncCommand.parse({
    action: "import", owner, since: 0,
    cards: { ...copy.cards, ...personal },
    last: localStorage.getItem(key) ?? copy.last,
  });
}
