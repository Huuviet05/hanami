import { useCallback, useEffect, useRef, useState } from "react";
import { DraftConflict, type Draft, type Sync } from "../session/cloud";
import { restoreDraft } from "./plan";

type SaveState = "idle" | "saving" | "failed" | "conflict" | "saved" | "updated" | "offline";

export function useDraft(storageKey: string, items: { choices: number }[], sync?: Sync,
  setDirty?: (dirty: "clear" | "saving" | "failed") => void, reviewing = false) {
  const [draft, setDraft] = useState(() => {
    if (sync) return restoreDraft(JSON.stringify(sync.initial), items);
    try { return restoreDraft(localStorage.getItem(storageKey), items); }
    catch { return restoreDraft(null, items); }
  });
  const [state, setState] = useState<SaveState>("idle");
  const [refreshing, setRefreshing] = useState(false);
  const revision = useRef(sync?.initial?.revision ?? 0);
  const pending = useRef<Draft | null>(null);
  const writing = useRef(false);
  const reading = useRef(false);
  const blocked = !!sync && (state === "saving" || state === "failed" || state === "conflict");
  const canRefresh = !!sync && !blocked && !reviewing;

  useEffect(() => {
    setDirty?.(!blocked ? "clear" : state === "saving" ? "saving" : "failed");
  }, [setDirty, state, blocked]);

  useEffect(() => {
    if (!sync) return;
    function warn(event: BeforeUnloadEvent) {
      if (writing.current || pending.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sync]);

  const refresh = useCallback(async () => {
    if (!sync || !canRefresh || reading.current || pending.current || writing.current) return;
    const seen = revision.current;
    reading.current = true;
    setRefreshing(true);
    // A learner may have selected an answer while the remote read was in flight.
    const unchanged = () => !pending.current && !writing.current && revision.current === seen;
    try {
      const next = await sync.latest();
      if (!unchanged()) return;
      if (next.revision > seen) {
        revision.current = next.revision;
        setDraft(restoreDraft(JSON.stringify(next), items));
        setState("updated");
      } else {
        setState(seen ? "saved" : "idle");
      }
    } catch {
      if (unchanged()) setState("offline");
    } finally {
      reading.current = false;
      setRefreshing(false);
    }
  }, [canRefresh, items, sync]);

  useEffect(() => {
    if (!canRefresh) return;
    function resume() {
      if (document.visibilityState === "visible") void refresh();
    }
    window.addEventListener("focus", resume);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.removeEventListener("focus", resume);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [canRefresh, refresh]);

  // Serialize writes per section. When users answer quickly, only the newest
  // pending snapshot needs to follow the revision already in flight.
  async function persist(next: Draft) {
    setDraft(next);
    if (!sync) {
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
        setState("saved");
      } catch { setState("failed"); }
      return;
    }
    pending.current = next;
    if (writing.current || state === "conflict") return;
    writing.current = true;
    setState("saving");
    try {
      while (pending.current) {
        const snapshot: Draft = pending.current;
        revision.current = await sync.save(snapshot, revision.current);
        if (snapshot === pending.current) pending.current = null;
      }
      setState("saved");
    } catch (error) { setState(error instanceof DraftConflict ? "conflict" : "failed"); }
    finally { writing.current = false; }
  }

  return {
    draft, persist, state, refresh, refreshing, canRefresh,
    canSubmit: !blocked && !refreshing,
    version: () => revision.current,
    conflict: () => setState("conflict"),
  };
}
