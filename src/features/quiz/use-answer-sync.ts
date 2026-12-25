"use client";
import { useEffect, useRef, useState } from "react";
import { quizResult, type QuizResult } from "./model";

export type SyncStatus = "ok" | "saving" | "failed" | "stale";

export function useAnswerSync({
  attemptId,
  initialChoices,
  initialSequences,
  finished,
}: {
  attemptId: string;
  initialChoices: Record<string, string | null>;
  initialSequences: Record<string, number>;
  finished: boolean;
}) {
  const [choices, setChoices] = useState<Record<string, string | null>>(initialChoices);
  const [status, setStatus] = useState<SyncStatus>("ok");
  const [submitError, setSubmitError] = useState<string>("");
  const [submitUnconfirmed, setSubmitUnconfirmed] = useState(false);
  const [incidentCode, setIncidentCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const sequences = useRef<Record<string, number>>({ ...initialSequences });
  const queue = useRef<{ item_id: string; option_id: string | null; sequence: number }[]>([]);
  const flushing = useRef(false);
  const submitReqId = useRef<string | null>(null);
  const submitLock = useRef(false);

  useEffect(() => {
    if (finished || (status !== "saving" && status !== "failed" && !submitUnconfirmed)) return;
    const guard = (event: BeforeUnloadEvent) => {
      if (queue.current.length || submitReqId.current) event.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [finished, status, submitUnconfirmed]);

  useEffect(() => {
    const onOnline = () => {
      if (queue.current.length && !flushing.current && status === "failed") void flush();
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  });

  async function flush(): Promise<boolean> {
    if (flushing.current) return false;
    flushing.current = true;
    setStatus("saving");
    try {
      while (queue.current.length) {
        const entry = queue.current[0]!;
        const res = await fetch(`/api/v1/attempts/${attemptId}/answers`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        });
        if (res.status === 409) {
          const body = (await res.json().catch(() => null)) as
            | { conflict?: string; current_sequence?: number; selected_option_id?: string | null }
            | null;
          if (body?.conflict === "locked") {
            queue.current = [];
            setStatus("stale");
            return false;
          }
          if (typeof body?.current_sequence === "number") {
            sequences.current[entry.item_id] = body.current_sequence;
            setChoices((prev) => ({
              ...prev,
              [entry.item_id]: body.selected_option_id ?? null,
            }));
          }
          queue.current.shift();
          setStatus("stale");
          return false;
        }
        if (!res.ok) {
          setStatus("failed");
          return false;
        }
        queue.current.shift();
      }
      setStatus("ok");
      return true;
    } catch {
      setStatus("failed");
      return false;
    } finally {
      flushing.current = false;
    }
  }

  function select(itemId: string, optionId: string | null) {
    if (finished || status === "stale" || submitting) return;
    const nextSeq = (sequences.current[itemId] ?? 0) + 1;
    sequences.current[itemId] = nextSeq;
    setChoices((prev) => ({ ...prev, [itemId]: optionId }));
    setSubmitError("");
    setSubmitUnconfirmed(false);
    setIncidentCode(null);
    submitReqId.current = null;
    queue.current.push({ item_id: itemId, option_id: optionId, sequence: nextSeq });
    void flush();
  }

  async function submitAttempt(answersPayload?: Record<string, string | null>): Promise<QuizResult | null> {
    if (submitLock.current || finished) return null;
    submitLock.current = true;
    setSubmitting(true);
    setSubmitError("");
    setIncidentCode(null);
    try {
      if (queue.current.length > 0 && !flushing.current) {
        const synced = await flush();
        if (!synced && queue.current.length > 0) {
          setSubmitError("Còn lựa chọn chưa lưu được lên máy chủ. Hãy bấm thử lưu lại hoặc kiểm tra kết nối.");
          return null;
        }
      }
      submitReqId.current ??= crypto.randomUUID();
      const res = await fetch(`/api/v1/attempts/${attemptId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          request_id: submitReqId.current,
          ...(answersPayload ? { answers: answersPayload } : {}),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { result?: unknown; message_vi?: string; incident_code?: string | null }
        | null;
      if (res.status === 409 && body?.result) {
        const parsed = quizResult.safeParse(body.result);
        if (parsed.success) {
          submitReqId.current = null;
          setSubmitUnconfirmed(false);
          return parsed.data;
        }
      }
      if (!res.ok) {
        setSubmitUnconfirmed(res.status >= 500 || res.status === 408);
        setIncidentCode(body?.incident_code ?? null);
        setSubmitError(
          body?.message_vi ?? "Chưa xác nhận được kết quả nộp bài. Hãy bấm Gửi lại để kiểm tra đúng lượt này.",
        );
        return null;
      }
      const parsed = quizResult.safeParse(body?.result);
      if (!parsed.success) {
        setSubmitUnconfirmed(true);
        setSubmitError("Phản hồi kết quả chưa hợp lệ. Hãy tải lại trang để kiểm tra.");
        return null;
      }
      submitReqId.current = null;
      setSubmitUnconfirmed(false);
      return parsed.data;
    } catch {
      setSubmitUnconfirmed(true);
      setSubmitError(
        "Mất kết nối khi nộp bài. Bấm Nộp bài lại để gửi cùng mã yêu cầu — hệ thống sẽ không chấm trùng.",
      );
      return null;
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  }

  return {
    choices,
    status,
    submitError,
    submitUnconfirmed,
    incidentCode,
    submitting,
    select,
    flush,
    submitAttempt,
    hasPendingRequest: () => submitReqId.current !== null,
  };
}
