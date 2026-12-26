"use client";

import { useEffect, useRef, useState } from "react";

export function usePreviewAudio() {
  const current = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState("");
  const [error, setError] = useState("");

  useEffect(() => () => {
    current.current?.pause();
    current.current = null;
  }, []);

  async function toggle(asset: string) {
    const stopping = playing === asset;
    current.current?.pause();
    current.current = null;
    setError("");
    setPlaying("");
    if (stopping) return;
    const audio = new Audio("/am-thanh/mau/" + asset);
    current.current = audio;
    const finish = (failed: boolean) => {
      if (current.current !== audio) return;
      current.current = null;
      setPlaying("");
      if (failed) setError(asset);
    };
    audio.onended = () => finish(false);
    audio.onerror = () => finish(true);
    setPlaying(asset);
    try {
      await audio.play();
    } catch {
      finish(true);
    }
  }

  return { playing, error, toggle };
}
