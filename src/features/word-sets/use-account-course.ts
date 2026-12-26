"use client";

import { useEffect, useRef, useState } from "react";
import { legacy, send, importEvent, importedKey } from "./course-transfer";
import { emptySnapshot, mergeChanges, syncCommand, type CardChange, type Snapshot, type SyncCommand } from "./course-sync";

type Pending = CardChange | Extract<SyncCommand, { action: "position" }>;
type Status = "loading" | "saving" | "saved" | "failed" | "conflict" | "expired";
const messages: Record<Status, string> = {
  loading: "Đang tải lịch ôn…",
  saving: "Đang lưu…",
  saved: "Đã đồng bộ với tài khoản",
  failed: "Chưa đồng bộ được. Kiểm tra kết nối và thử lại.",
  expired: "Phiên đăng nhập đã thay đổi. Hãy đăng nhập lại đúng tài khoản.",
  conflict: "Thẻ đã thay đổi ở thiết bị khác. Đã tải lịch mới.",
};

export function useAccountCourse(storage: string, owner?: string) {
  const [snapshot, setSnapshot] = useState(emptySnapshot);
  const [status, setStatus] = useState<Status>("loading");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  const channel = useRef<{ push: (cmd: Pending) => void; retry: () => void } | null>(null);

  useEffect(() => {
    if (!owner) return;
    const pendingKey = storage + ":pending";
    let mounted = true;
    let running = false;
    let needsRefresh = false;
    let current = emptySnapshot();
    let initialized = false;
    let queued: Pending | undefined;
    try {
      const stored = syncCommand.safeParse(JSON.parse(sessionStorage.getItem(pendingKey) || "null"));
      if (stored.success && stored.data.owner === owner && stored.data.action !== "read" && stored.data.action !== "import")
        queued = stored.data;
    } catch { /* In-memory retry remains available. */ }

    function persist(cmd?: Pending) {
      try {
        if (cmd) sessionStorage.setItem(pendingKey, JSON.stringify(cmd));
        else sessionStorage.removeItem(pendingKey);
      } catch { /* A beforeunload warning also covers unavailable storage. */ }
    }

    async function sync() {
      if (running || !owner || !mounted) return;
      running = true;
      try {
        do {
          const mutation = queued;
          const cmd: SyncCommand = mutation
            ? { ...mutation, since: mutation.action === "position" ? mutation.since : current.version }
            : initialized ? { action: "read", owner, since: current.version } : legacy(owner, storage);
          if (mutation || cmd.action === "import") setStatus("saving");
          const result = await send(cmd);
          if (!mounted) return;
          if (cmd.action === "import") {
            try {
              localStorage.removeItem(storage + ":fsrs");
              localStorage.removeItem(storage);
            } catch { /* Re-import never overwrites existing schedules. */ }
          }
          if (mutation && queued === mutation) {
            queued = undefined;
            persist();
            setPending(false);
          }
          // A reloaded tab may have a pending position based on a nonzero cursor.
          // Fetch a complete snapshot once before accepting incremental updates.
          if (!initialized && cmd.since > 0) {
            current = mergeChanges(emptySnapshot(), await send({ action: "read", owner, since: 0 }));
            if (!mounted) return;
          } else {
            current = mergeChanges(current, result);
          }
          initialized = true;
          if (!queued) {
            setSnapshot(current);
            setReady(true);
            setStatus(result.status === "conflict" ? "conflict" : "saved");
          }
        } while (queued && mounted);
      } catch (err) {
        if (mounted) setStatus(err instanceof Error && err.message === "expired" ? "expired" : "failed");
      } finally {
        running = false;
        if (needsRefresh && mounted) {
          needsRefresh = false;
          void sync();
        }
      }
    }

    function push(cmd: Pending) {
      if (queued && queued.action !== "position") return;
      queued = cmd;
      persist(cmd);
      setPending(cmd.action !== "position");
      setStatus("saving");
      void sync();
    }
    channel.current = { push, retry: sync };
    const refresh = () => { if (!document.hidden) void sync(); };
    function imported(e: Event) {
      if (e instanceof StorageEvent && e.key !== importedKey) return;
      if (running) needsRefresh = true;
      else void sync();
    }
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (queued) { e.preventDefault(); e.returnValue = true; }
    };
    const start = window.setTimeout(sync, 0);
    const interval = window.setInterval(refresh, 60000);
    window.addEventListener(importEvent, imported);
    window.addEventListener("storage", imported);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      mounted = false;
      channel.current = null;
      clearTimeout(start);
      clearInterval(interval);
      window.removeEventListener(importEvent, imported);
      window.removeEventListener("storage", imported);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [owner, storage]);

  function position(value: string | null) {
    if (!owner || !ready || pending || snapshot.last === value) return;
    channel.current?.push({ action: "position", last: value, owner, since: snapshot.version });
  }
  function change(cmd: CardChange, optimistic: Snapshot["progress"]) {
    if (pending || !ready || !channel.current) return false;
    channel.current.push(cmd);
    setSnapshot({ ...snapshot, last: cmd.last, progress: optimistic });
    return true;
  }
  return {
    ...snapshot, status, message: messages[status], ready, pending,
    retry: () => channel.current?.retry(), position, change,
  };
}
