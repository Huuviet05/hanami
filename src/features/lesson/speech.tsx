"use client";

import { useI18n } from "@/i18n/client";
import { Volume2, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Waveform } from "@/components/ui/waveform";

export function useJapaneseSpeech(scope?: string) {
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState("");
  const [lastScope, setLastScope] = useState(scope);
  if (lastScope !== scope) {
    setLastScope(scope);
    setPlaying("");
    setError("");
  }
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  useEffect(() => {
    // Some browsers load their voice catalog asynchronously after this first call.
    window.speechSynthesis?.getVoices();
    return () => {
      if (current.current) {
        current.current = null;
        window.speechSynthesis.cancel();
      }
    };
  }, [scope]);
  function play(text: string) {
    setError("");
    const synth = window.speechSynthesis;
    if (!synth || !window.SpeechSynthesisUtterance) return setError("Thiết bị chưa hỗ trợ đọc văn bản.");
    const stopping = current.current?.text === text;
    current.current = null;
    synth.cancel();
    setPlaying("");
    if (stopping) return;
    const voices = synth.getVoices();
    const japanese = voices.filter((v) => /^ja\b|^ja_/i.test(v.lang));
    const voice = japanese.find(v => v.localService) ?? japanese[0];
    if (!voice && voices.length) return setError("Chưa tìm thấy giọng Nhật. Hãy bật giọng Nhật trên thiết bị rồi thử lại.");
    const speech = new SpeechSynthesisUtterance(text);
    current.current = speech;
    if (voice) speech.voice = voice;
    speech.lang = "ja-JP";
    speech.rate = 0.85;
    speech.onend = () => {
      if (speech === current.current) {
        setPlaying("");
        current.current = null;
      }
    };
    speech.onerror = (event) => {
      if (speech !== current.current) return;
      if (!["interrupted", "canceled"].includes(event.error))
        setError("Không phát được. Kiểm tra giọng Nhật của thiết bị rồi thử lại.");
      setPlaying("");
      current.current = null;
    };
    setPlaying(text);
    synth.speak(speech);
  }
  return { play, playing, error };
}

export function Speech({ text, label }: { text: string; label: string }) {
  const tr = useI18n();
  const { play, playing, error } = useJapaneseSpeech();
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2.5">
        {playing && <Waveform playing className="text-accent" />}
        <Button
          className="rounded-full"
          variant="soft"
          size="icon"
          aria-label={(playing ? (tr("Dừng") + " ") : error ? (tr("Thử nghe lại") + " ") : tr("Nghe") + " ") + label}
          onClick={() => play(text)}
        >
          {playing ? <Square /> : <Volume2 />}
        </Button>
      </div>
      {error && (
        <p role="status" className="max-w-40 text-xs text-accent">
          {tr(error)}
        </p>
      )}
    </div>
  );
}
