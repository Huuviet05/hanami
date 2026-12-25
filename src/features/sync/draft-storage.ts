// Scoped sessionStorage helpers so unsent drafts never bleed across accounts on a shared browser.
const PREFIX = "hanami:v1:";

export function draftKey(accountId: string, scope: string) {
  return `${PREFIX}${accountId}:${scope}`;
}

export function writeDraft<T>(accountId: string, scope: string, value: T) {
  try {
    sessionStorage.setItem(draftKey(accountId, scope), JSON.stringify(value));
  } catch {
    // Ignore storage quota or private-mode restrictions; caller keeps in-memory state.
  }
}

export function readDraft<T>(accountId: string, scope: string): T | null {
  try {
    const raw = sessionStorage.getItem(draftKey(accountId, scope));
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function removeDraft(accountId: string, scope: string) {
  try {
    sessionStorage.removeItem(draftKey(accountId, scope));
  } catch {
    // ignore
  }
}

export function clearAllHanamiDrafts(accountId?: string) {
  try {
    const match = accountId ? `${PREFIX}${accountId}:` : PREFIX;
    const keys: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const k = sessionStorage.key(i);
      if (k?.startsWith(match)) keys.push(k);
    }
    for (const k of keys) sessionStorage.removeItem(k);
  } catch {
    // ignore
  }
}
