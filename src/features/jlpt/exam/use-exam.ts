import { useCallback, useEffect, useRef, useState } from "react";
import { ExamError, type Api, type PageData } from "./client";
import { useActivity } from "../pace/use-activity";
import { sliceSheet, range, type Sheet } from "./model";

export function useExam(api: Api, initial: PageData, display: (next: PageData) => void, active: number) {
  const [run, setRun] = useState(initial.run);
  const [sheet, show] = useState(() => sliceSheet(run));
  const [offline, setOffline] = useState(false);
  const [saving, setSaving] = useState(false);
  const [failure, fail] = useState<"conflict" | "network" | "action" | null>(null);
  const [busy, setBusy] = useState(false);
  const [seconds, tick] = useState(() => Math.ceil((initial.until - performance.now()) / 1000));
  const current = useRef(initial);
  const local = useRef(sheet);
  const pending = useRef<Sheet | null>(null);
  const queue = useRef<Promise<boolean> | null>(null);
  const reconnect = useRef(false);
  const locked = useRef(false);
  const expired = seconds <= 0;
  const listeningIndex=sheet.pos-range(run.period,run.stage)[0];
  const pace=useActivity(sheet.marks.length,expired||busy||failure ? -1 : run.stage===2?listeningIndex:active);

  const receive = useCallback((next: PageData) => {
    current.current = next;
    const r = next.run;
    if (r.status !== "running" || r.stage !== initial.run.stage) {
      display(next);
      return false;
    }
    setRun(r);
    tick(Math.ceil((next.until - performance.now()) / 1000));
    return true;
  }, [display, initial.run.stage]);

  const read = useCallback(async (force = false) => {
    if (locked.current || queue.current || (!force && pending.current)) return;
    locked.current = true;
    setBusy(true);
    try {
      const before=current.current.run.revision;
      const next = await api.send({ op: "read", id: current.current.run.id });
      if (receive(next)) {
        if(force || next.run.revision!==before) pace.reset();
        local.current = sliceSheet(next.run);
        pending.current = null;
        show(local.current);
        fail(null);
      }
    } catch { fail("action"); }
    finally { locked.current = false; setBusy(false); }
  }, [api, receive, pace]);

  useEffect(() => {
    let checking = false;
    function update() {
      const left = Math.ceil((current.current.until - performance.now()) / 1000);
      tick(left);
      // A failed save cannot keep a timed section open. At the deadline the
      // server decides what was received. Never replay old marks into the next part.
      if (left <= 0 && !checking && !locked.current && !queue.current && navigator.onLine && failure !== "action") {
        checking = true;
        void read(true).finally(() => { checking = false; });
      }
    }
    const timer = setInterval(update, 500);
    function visible() {
      if (document.visibilityState === "visible") {
        if (performance.now() >= current.current.until) update();
        else if (!failure) void read();
      }
    }
    function guard(event: BeforeUnloadEvent) {
      if (pending.current || queue.current) event.preventDefault();
    }
    document.addEventListener("visibilitychange", visible);
    const check = () => {
      reconnect.current = navigator.onLine;
      setOffline(!navigator.onLine);
      if (navigator.onLine) visible();
    };
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    window.addEventListener("beforeunload", guard);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
      window.removeEventListener("beforeunload", guard);
    };
  }, [read, failure]);

  const flush = useCallback((): Promise<boolean> => {
    if (queue.current) return queue.current;
    setSaving(true);
    fail(null);
    const write = async () => {
      try {
        while (pending.current) {
          if (performance.now() >= current.current.until) {
            fail("network");
            return false;
          }
          const snapshot: Sheet = pending.current;
          const { id, revision } = current.current.run;
          const activity=pace.snapshot();
          const result = await api.send({ op: "save", id, revision, ...snapshot, activity });
          pace.acknowledge(activity);
          if (!receive(result)) return false;
          if (pending.current === snapshot) pending.current = null;
        }
        return true;
      } catch (err) {
        fail(err instanceof ExamError && err.status === 409 ? "conflict" : "network");
        return false;
      } finally { queue.current = null; setSaving(false); }
    };
    queue.current = Promise.resolve().then(write);
    return queue.current;
  }, [api, receive, pace]);

  useEffect(() => {
    // A disconnect may finish rejecting an in-flight fetch after the browser
    // comes back online. Wait for that write, then try just once per reconnect.
    if (!reconnect.current || offline || saving || busy) return;
    reconnect.current = false;
    if (failure === "action") {
      void read(true);
    } else if (failure === "network" && pending.current && performance.now() < current.current.until) {
      void flush();
    }
  }, [offline, saving, busy, failure, flush, read]);

  const save = useCallback((patch: Partial<Sheet> | ((sheet: Sheet) => Partial<Sheet>)) => {
    if (locked.current || expired || failure === "conflict" || failure === "action") return;
    const snapshot = { ...local.current, ...(typeof patch === "function" ? patch(local.current) : patch) };
    local.current = snapshot;
    pending.current = snapshot;
    show(snapshot);
    if (!failure) void flush();
  }, [expired, failure, flush]);

  async function action(op: "finish" | "advance" | "incident" | "abort" | "fault") {
    if (locked.current || failure) return;
    locked.current = true;
    setBusy(true);
    try {
      if (queue.current && !(await queue.current)) return;
      const { id, revision } = current.current.run;
      const activity=op==="finish"||op==="advance"?pace.snapshot():undefined;
      const next = await api.send({ op, id, revision, activity });
      if(activity) pace.acknowledge(activity);
      if (receive(next)) {
        local.current = sliceSheet(next.run);
        show(local.current);
      }
    } catch (err) {
      fail(err instanceof ExamError && err.status === 409 ? "conflict" : "action");
    } finally { locked.current = false; setBusy(false); }
  }

  return { pace, run, sheet, offline, save, action, seconds, expired, busy, saving, failure, read, flush };
}
