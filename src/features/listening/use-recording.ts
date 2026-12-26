"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Take = { url: string; index: number };
export function useRecording() {
  const [state, setState] = useState<"idle" | "asking" | "recording">("idle");
  const [take, setTake] = useState<Take | null>(null);
  const [error, setError] = useState("");
  const player = useRef<HTMLAudioElement>(null);
  const capture = useRef<MediaRecorder | null>(null);
  const timeout = useRef(0);
  const version = useRef(0);
  const url = useRef("");
  const release = useCallback(() => {
    window.clearTimeout(timeout.current);
    const recorder = capture.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    recorder?.stream.getTracks().forEach(track => track.stop());
    capture.current = null;
  }, []);
  const clear = useCallback(() => {
    ++version.current;
    release();
    player.current?.pause();
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = "";
  }, [release]);
  const discard = useCallback(() => {
    clear();
    setTake(null);
    setState("idle");
    setError("");
  }, [clear]);
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        player.current?.pause();
        if (capture.current || !url.current) discard();
      }
    };
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", discard);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", discard);
      clear();
    };
  }, [clear, discard]);

  async function record(index: number) {
    discard();
    const token = version.current;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt chưa hỗ trợ ghi âm. Bạn vẫn có thể nghe và nói theo.");
      return;
    }
    setState("asking");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (token !== version.current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      capture.current = recorder;
      recorder.ondataavailable = event => {
        if (token === version.current && event.data.size) chunks.push(event.data);
      };
      recorder.onstop = () => {
        if (token !== version.current) return;
        release();
        setState("idle");
        if (!chunks.length) { setError("Bản thu trống. Hãy ghi lại."); return; }
        url.current = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType || chunks[0].type }));
        setTake({ index, url: url.current });
      };
      recorder.onerror = () => {
        if (token !== version.current) return;
        discard();
        setError("Ghi âm bị gián đoạn. Bạn có thể thử lại.");
      };
      recorder.start();
      setState("recording");
      timeout.current = window.setTimeout(release, 30000);
    } catch {
      stream?.getTracks().forEach(track => track.stop());
      if (token !== version.current) return;
      discard();
      setError("Không dùng được mic. Kiểm tra quyền ghi âm hoặc tiếp tục nói theo không cần mic.");
    }
  }
  const attachPlayer = useCallback((node: HTMLAudioElement | null) => { player.current = node; }, []);
  const pause = () => player.current?.pause();
  return { attachPlayer, pause, state, take, error, record, discard, finish: release, busy: state !== "idle" };
}
