"use client";

import { Volume2, Square } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Waveform } from "@/components/ui/waveform";

export function Speech({ text, label }: { text: string; label: string }) {
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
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
  }, []);
  function play() {
    setError("");
    const synth = window.speechSynthesis;
    if (!synth) return setError("Thiết bị chưa hỗ trợ đọc văn bản.");
    synth.cancel();
    if (playing) {
      current.current = null;
      setPlaying(false);
      return;
    }
    const voices = synth.getVoices();
    const voice = voices.find((v) => v.lang.startsWith("ja"));
    if (!voice) return setError("Chưa tìm thấy giọng Nhật. Hãy bật giọng Nhật trên thiết bị rồi thử lại.");
    const speech = new SpeechSynthesisUtterance(text);
    current.current = speech;
    speech.voice = voice;
    speech.lang = "ja-JP";
    speech.rate = 0.85;
    speech.onend = () => {
      if (speech === current.current) {
        setPlaying(false);
        current.current = null;
      }
    };
    speech.onerror = (event) => {
      if (speech !== current.current) return;
      if (!["interrupted", "canceled"].includes(event.error))
        setError("Không phát được. Kiểm tra giọng Nhật của thiết bị rồi thử lại.");
      setPlaying(false);
      current.current = null;
    };
    setPlaying(true);
    synth.speak(speech);
  }
  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2.5">
        {playing && <Waveform playing className="text-accent" />}
        <Button
          className="rounded-full"
          variant="soft"
          size="icon"
          aria-label={(playing ? "Dừng " : error ? "Thử nghe lại " : "Nghe ") + label}
          onClick={play}
        >
          {playing ? <Square /> : <Volume2 />}
        </Button>
      </div>
      {error && (
        <p role="status" className="max-w-40 text-xs text-accent">
          {error}
        </p>
      )}
    </div>
  );
}
