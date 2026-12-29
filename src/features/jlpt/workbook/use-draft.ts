import { useEffect, useRef, useState } from "react";
import type { Draft, Sync } from "../session/cloud";
import { restoreDraft } from "./plan";

export function useDraft(storageKey: string, items: { choices: number }[], sync?: Sync, setDirty?: (dirty: "clear" | "saving" | "failed") => void) {
  const [draft, setDraft] = useState(() => {
    if (sync) return restoreDraft(JSON.stringify(sync.initial), items);
    try { return restoreDraft(localStorage.getItem(storageKey), items); }
    catch { return restoreDraft(null, items); }
  });
  const [state, setState] = useState<"idle" | "saving" | "failed" | "conflict" | "saved">("idle");
  const pending = useRef<Draft | null>(null);
  const writing = useRef(false);

  useEffect(() => {
    setDirty?.(!sync ? "clear" : state === "saving" ? "saving" : state === "failed" || state === "conflict" ? "failed" : "clear");
  }, [setDirty, state, sync]);

  useEffect(() => {
    if (!sync) return;
    function warn(event: BeforeUnloadEvent) {
      if (writing.current || pending.current) event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sync]);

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
        const status = await sync.save(snapshot);
        if (status === "conflict") {
          setState("conflict");
          return;
        }
        if (snapshot === pending.current) pending.current = null;
      }
      setState("saved");
    } catch { setState("failed"); }
    finally { writing.current = false; }
  }
  return { draft, persist, state };
}
