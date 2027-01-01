"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GRAMMAR_ID_REGEX, type GrammarProgressItem, type GrammarProgressMap, type GrammarStatus } from "./model";
import {
  emptyGrammarSnapshot,
  grammarItemStateSchema,
  grammarSyncResultSchema,
  mergeGrammarChanges,
  mergeGrammarItem,
  type GrammarSnapshot,
  type GrammarSyncCommand,
} from "./sync";

export const GRAMMAR_GUEST_KEY = "hanami:grammar:v1:guest";
const GRAMMAR_IMPORTED_KEY = "hanami:grammar:v1:imported";
export const GRAMMAR_SYNC_EVENT = "hanami:grammar-synced";

type StoredGuest = {
  items: GrammarProgressMap;
  last: string | null;
};

export function readGuestGrammar(): StoredGuest {
  try {
    const raw = localStorage.getItem(GRAMMAR_GUEST_KEY);
    if (!raw) return { items: {}, last: null };
    const parsed = JSON.parse(raw) as { items?: unknown; last?: unknown };
    const items: GrammarProgressMap = {};
    if (parsed.items && typeof parsed.items === "object") {
      for (const [id, val] of Object.entries(parsed.items as Record<string, unknown>)) {
        if (!GRAMMAR_ID_REGEX.test(id)) continue;
        const ok = grammarItemStateSchema.safeParse(val);
        if (ok.success && (ok.data.status !== "unseen" || ok.data.favorite)) {
          items[id] = ok.data;
        }
      }
    }
    const last = typeof parsed.last === "string" && GRAMMAR_ID_REGEX.test(parsed.last) ? parsed.last : null;
    return { items, last };
  } catch {
    return { items: {}, last: null };
  }
}

export function writeGuestGrammar(data: StoredGuest) {
  try {
    localStorage.setItem(GRAMMAR_GUEST_KEY, JSON.stringify(data));
    window.dispatchEvent(new Event(GRAMMAR_SYNC_EVENT));
    return true;
  } catch {
    return false;
  }
}

async function postGrammarSync(cmd: GrammarSyncCommand) {
  const response = await fetch("/api/v1/grammar/progress", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
    cache: "no-store",
    keepalive: cmd.action === "position",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 401 || response.status === 403) throw new Error("expired");
  if (!response.ok) throw new Error("sync");
  return grammarSyncResultSchema.parse(await response.json());
}

type ImportedReceipt = { items: Record<string, string>; last: string | null };

function readImportReceipt(owner?: string): ImportedReceipt {
  try {
    const raw = localStorage.getItem(owner ? `${GRAMMAR_IMPORTED_KEY}:${owner}` : GRAMMAR_IMPORTED_KEY);
    if (!raw) return { items: {}, last: null };
    const parsed = JSON.parse(raw) as ImportedReceipt;
    return { items: parsed.items ?? {}, last: parsed.last ?? null };
  } catch {
    return { items: {}, last: null };
  }
}

function writeImportReceipt(receipt: ImportedReceipt) {
  try {
    localStorage.setItem(GRAMMAR_IMPORTED_KEY, JSON.stringify(receipt));
  } catch {
    /* Optional receipt storage */
  }
}

export async function importGuestGrammarProgress(owner: string, onStart?: () => void) {
  const guest = readGuestGrammar();
  const ids = Object.keys(guest.items);
  if (!ids.length && !guest.last) return null;

  // Do not import the same guest session into another account on a shared browser.
  const receipt = readImportReceipt();
  const legacy = readImportReceipt(owner);
  const pendingItems: GrammarProgressMap = {};
  for (const id of ids) {
    const entry = guest.items[id]!;
    const stamp = `${entry.status}:${entry.favorite ? 1 : 0}:${entry.updated_at}`;
    if (receipt.items[id] !== stamp && legacy.items[id] !== stamp) {
      pendingItems[id] = entry;
    }
  }
  const pendingLast = guest.last && guest.last !== receipt.last && guest.last !== legacy.last ? guest.last : null;
  if (!Object.keys(pendingItems).length && !pendingLast) return null;

  onStart?.();
  const result = await postGrammarSync({
    action: "import",
    owner,
    since: 0,
    items: pendingItems,
    last: pendingLast,
  });

  const nextReceipt: ImportedReceipt = {
    items: { ...receipt.items },
    last: pendingLast ?? receipt.last,
  };
  for (const [id, entry] of Object.entries(pendingItems)) {
    nextReceipt.items[id] = `${entry.status}:${entry.favorite ? 1 : 0}:${entry.updated_at}`;
  }
  writeImportReceipt(nextReceipt);
  window.dispatchEvent(new Event(GRAMMAR_SYNC_EVENT));
  return result;
}

export type GrammarSyncStatus = "loading" | "ready" | "saving" | "saved" | "failed" | "expired";

export function useGrammarProgress(owner?: string) {
  const [snapshot, setSnapshot] = useState<GrammarSnapshot>(emptyGrammarSnapshot);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<GrammarSyncStatus>(owner ? "loading" : "ready");
  const [error, setError] = useState<string | null>(null);
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const snapshotRef = useRef(snapshot);
  const readCounter = useRef(0);
  const invalidateReads = useCallback(() => { readCounter.current++; }, []);
  const writeFailed = useRef(false);

  const inFlightIds = useRef<Set<string>>(new Set());
  const pendingPosition = useRef<{ timer: number; last: string | null } | null>(null);

  const flushPosition = useCallback(() => {
    const pending = pendingPosition.current;
    if (!owner || !pending) return;
    window.clearTimeout(pending.timer);
    pendingPosition.current = null;
    void postGrammarSync({
      action: "position",
      owner,
      since: snapshotRef.current.version,
      last: pending.last,
    }).catch(() => {
      // The focus URL also carries the current entry for a local reload.
    });
  }, [owner]);

  const loadAccount = useCallback(
    async (full = false) => {
      if (!owner) return;
      const request = ++readCounter.current;
      try {
        const since = full ? 0 : snapshotRef.current.version;
        const result = await postGrammarSync({ action: "read", owner, since });
        if (request !== readCounter.current || result.version < snapshotRef.current.version) return;
        const merged = mergeGrammarChanges(snapshotRef.current, result);
        snapshotRef.current = merged;
        setSnapshot(merged);
        setReady(true);
        if (!writeFailed.current && !inFlightIds.current.size) {
          setStatus("saved");
          setError(null);
        }
      } catch (err) {
        if (request !== readCounter.current || writeFailed.current) return;
        setReady(true);
        if (err instanceof Error && err.message === "expired") {
          setStatus("expired");
          setError("Phiên đăng nhập đã thay đổi. Hãy đăng nhập lại để đồng bộ tiến độ ngữ pháp.");
        } else {
          setStatus("failed");
          setError("Chưa đồng bộ được tiến độ ngữ pháp. Kiểm tra kết nối rồi thử lại.");
        }
      }
    },
    [owner],
  );

  useEffect(() => {
    if (!owner) {
      const frame = requestAnimationFrame(() => {
        const guest = readGuestGrammar();
        const next: GrammarSnapshot = { version: 0, last: guest.last, progress: guest.items };
        snapshotRef.current = next;
        setSnapshot(next);
        setReady(true);
        setStatus("ready");
      });
      const onStorage = (e: Event) => {
        if (e instanceof StorageEvent && e.key !== GRAMMAR_GUEST_KEY) return;
        const guest = readGuestGrammar();
        const next: GrammarSnapshot = { version: 0, last: guest.last, progress: guest.items };
        snapshotRef.current = next;
        setSnapshot(next);
      };
      window.addEventListener("storage", onStorage);
      window.addEventListener(GRAMMAR_SYNC_EVENT, onStorage);
      return () => {
        cancelAnimationFrame(frame);
        window.removeEventListener("storage", onStorage);
        window.removeEventListener(GRAMMAR_SYNC_EVENT, onStorage);
      };
    }

    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void loadAccount(true);
    }, 0);
    const refresh = () => {
      if (document.hidden) flushPosition();
      else if (active) void loadAccount(false);
    };
    const onSynced = () => {
      if (active) void loadAccount(true);
    };
    window.addEventListener("pagehide", flushPosition);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(GRAMMAR_SYNC_EVENT, onSynced);
    return () => {
      active = false;
      invalidateReads();
      window.clearTimeout(timer);
      window.removeEventListener("pagehide", flushPosition);
      flushPosition();
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(GRAMMAR_SYNC_EVENT, onSynced);
    };
  }, [owner, loadAccount, invalidateReads, flushPosition]);

  const mutateItem = useCallback(
    async (
      id: string,
      updater: (prev: GrammarProgressItem | undefined) => { status: GrammarStatus; favorite: boolean },
      options?: { setLast?: boolean; field?: "favorite" | "status" },
    ) => {
      if (!ready || !GRAMMAR_ID_REGEX.test(id)) return false;
      if (inFlightIds.current.has(id)) return false;

      const prevSnap = snapshotRef.current;
      const prevItem = prevSnap.progress[id];
      const nextFields = updater(prevItem);
      const nowIso = new Date().toISOString();
      const nextProgress: GrammarProgressMap = { ...prevSnap.progress };
      if (nextFields.status === "unseen" && !nextFields.favorite) {
        delete nextProgress[id];
      } else {
        nextProgress[id] = {
          status: nextFields.status,
          favorite: nextFields.favorite,
          updated_at: nowIso,
        };
      }
      const nextLast = options?.setLast ? id : prevSnap.last;
      const optimisticSnap: GrammarSnapshot = {
        ...prevSnap,
        last: nextLast,
        progress: nextProgress,
      };

      // Optimistic update
      snapshotRef.current = optimisticSnap;
      setSnapshot(optimisticSnap);
      writeFailed.current = false;
      setError(null);

      if (!owner) {
        const saved = writeGuestGrammar({ items: nextProgress, last: nextLast });
        if (!saved) {
          snapshotRef.current = prevSnap;
          setSnapshot(prevSnap);
          setStatus("failed");
          setError("Trình duyệt không cho phép lưu tiến độ ngữ pháp. Trạng thái trước đã được khôi phục.");
          return false;
        }
        setStatus("saved");
        return true;
      }

      if (options?.setLast && pendingPosition.current) {
        window.clearTimeout(pendingPosition.current.timer);
        pendingPosition.current = null;
      }
      inFlightIds.current.add(id);
      setBusyIds((prev) => ({ ...prev, [id]: true }));
      setStatus("saving");
      try {
        const result = await postGrammarSync({
          action: "update",
          field: options?.field ?? "status",
          owner,
          since: prevSnap.version,
          id,
          status: nextFields.status,
          favorite: nextFields.favorite,
          ...(options?.setLast ? { last: id } : {}),
        });
        const confirmed = mergeGrammarChanges(snapshotRef.current, result);
        snapshotRef.current = confirmed;
        setSnapshot(confirmed);
        setStatus("saved");
        return true;
      } catch (err) {
        writeFailed.current = true;
        // Rollback only this item & last if it failed
        const rolledProgress = { ...snapshotRef.current.progress };
        if (prevItem) rolledProgress[id] = prevItem;
        else delete rolledProgress[id];
        const rolled: GrammarSnapshot = {
          ...snapshotRef.current,
          last: options?.setLast && snapshotRef.current.last === id ? prevSnap.last : snapshotRef.current.last,
          progress: rolledProgress,
        };
        snapshotRef.current = rolled;
        setSnapshot(rolled);
        if (err instanceof Error && err.message === "expired") {
          setStatus("expired");
          setError("Phiên đăng nhập đã hết hạn. Thay đổi chưa được lưu và đã khôi phục lại.");
        } else {
          setStatus("failed");
          setError("Không lưu được tiến độ ngữ pháp. Đã khôi phục trạng thái trước, hãy thử lại.");
        }
        return false;
      } finally {
        inFlightIds.current.delete(id);
        setBusyIds((prev) => {
          const copy = { ...prev };
          delete copy[id];
          return copy;
        });
      }
    },
    [owner, ready],
  );

  const setItemStatus = useCallback(
    (id: string, nextStatus: GrammarStatus, options?: { setLast?: boolean }) =>
      mutateItem(id, (prev) => ({ status: nextStatus, favorite: prev?.favorite ?? false }), options),
    [mutateItem],
  );

  const toggleMastered = useCallback(
    (id: string, options?: { setLast?: boolean }) =>
      mutateItem(
        id,
        (prev) => ({
          status: prev?.status === "mastered" ? "learning" : "mastered",
          favorite: prev?.favorite ?? false,
        }),
        options,
      ),
    [mutateItem],
  );

  const toggleFavorite = useCallback(
    (id: string) =>
      mutateItem(id, (prev) => ({
        status: prev?.status ?? "unseen",
        favorite: !(prev?.favorite ?? false),
      }), { field: "favorite" }),
    [mutateItem],
  );

  const recordPosition = useCallback(
    (id: string | null) => {
      if (!ready || (id !== null && !GRAMMAR_ID_REGEX.test(id))) return;
      if (snapshotRef.current.last === id) return;
      const next: GrammarSnapshot = { ...snapshotRef.current, last: id };
      snapshotRef.current = next;
      setSnapshot(next);

      if (!owner) {
        writeGuestGrammar({ items: next.progress, last: id });
        return;
      }
      if (pendingPosition.current) window.clearTimeout(pendingPosition.current.timer);
      pendingPosition.current = { timer: window.setTimeout(flushPosition, 320), last: id };
    },
    [owner, ready, flushPosition],
  );

  return {
    progress: snapshot.progress,
    last: snapshot.last,
    version: snapshot.version,
    ready,
    status,
    error,
    busyIds,
    dismissError: () => {
      writeFailed.current = false;
      setError(null);
    },
    retrySync: () => {
      writeFailed.current = false;
      if (owner) void loadAccount(true);
      else setError(null);
    },
    setItemStatus,
    toggleMastered,
    toggleFavorite,
    recordPosition,
    mergeItem: mergeGrammarItem,
  };
}
