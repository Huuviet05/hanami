"use client";
import { useEffect, useState, useRef } from "react";
import { savePosition } from "./actions";
import type { Attempt, Bookmark } from "./model";

export function useBookmark(id: string, lesson: Attempt) {
  const [step, setStep] = useState(lesson.step);
  const [positions, setPositions] = useState(lesson.positions);
  const [seen, setSeen] = useState(lesson.seen);
  const [opened, setOpened] = useState(lesson.opened);
  const [status, setStatus] = useState<"ok" | "saving" | "failed" | "stale">("ok");
  const queue = useRef<Bookmark[]>([]);
  const busy = useRef(false);
  const version = useRef(lesson.version);
  useEffect(() => {
    if (status !== "saving" && status !== "failed") return;
    const guard = (event: BeforeUnloadEvent) => {
      if (queue.current.length) event.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [status]);
  useEffect(() => {
    const onOnline = () => {
      if (queue.current.length && !busy.current && status === "failed") void flush();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  });
  async function flush() {
    if (busy.current) return;
    busy.current = true;
    setStatus("saving");
    try {
      while (queue.current.length) {
        const next = await savePosition(id, version.current, queue.current[0]);
        if (next === "stale") {
          setStatus("stale");
          return;
        }
        if (next === null) {
          setStatus("failed");
          return;
        }
        version.current = next;
        queue.current.shift();
      }
      setStatus("ok");
    } catch {
      setStatus("failed");
    } finally {
      busy.current = false;
    }
  }
  function move(to: number, position = positions[to] ?? 0, change: { sense?: string; line?: string } = {}) {
    if (lesson.finished || status === "stale") return;
    setPositions((prev) => ({ ...prev, [to]: position }));
    setStep(to);
    if (change.sense) setOpened(change.sense);
    const line = change.line;
    if (line) setSeen((prev) => Array.from(new Set([...prev, line])));
    queue.current.push({ step: to, position, ...change });
    void flush();
  }
  return { move, step, position: positions[step] ?? 0, seen, opened, status, flush };
}
