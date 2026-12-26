"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Line } from "@/features/study/model";
import { decodeLesson } from "./audio";
import { frame, plan, type Range, type Settings } from "./timeline";

type Phase = "loading" | "ready" | "play" | "echo" | "gap" | "paused" | "done" | "failed";
const idle = { phase: "ready" as Phase, position: 0, turn: 1, remaining: 0 };

export function usePlayer(lines: Line[], initial = 0) {
  const [retry, reload] = useState(0);
  const [starts, setStarts] = useState<number[]>([]);
  const [view, setView] = useState({ ...idle, phase: "loading" as Phase });
  const sound = useRef<{ context: AudioContext; buffer: AudioBuffer } | null>(null);
  const nodes = useRef<AudioBufferSourceNode[]>([]);
  const raf = useRef(0);
  const generation = useRef(0);
  const resume = useRef<(() => void) | null>(null);
  const position = useRef(0);
  const clear = useCallback(() => {
    ++generation.current;
    cancelAnimationFrame(raf.current);
    resume.current = null;
    for (const node of nodes.current) {
      node.stop();
      node.disconnect();
    }
    nodes.current = [];
  }, []);
  const stop = useCallback((at = 0) => {
    clear();
    position.current = at;
    setView(v => sound.current ? { ...idle, position: at } : v);
  }, [clear]);

  useEffect(() => {
    const controller = new AbortController();
    let context: AudioContext | undefined;
    async function load() {
      try {
        context = new AudioContext();
        const decoded = await decodeLesson(context, lines, controller.signal);
        if (controller.signal.aborted) return;
        sound.current = { context, buffer: decoded.buffer };
        setStarts(decoded.starts);
        position.current = decoded.starts[initial] ?? 0;
        setView({ ...idle, position: position.current });
      } catch {
        if (!controller.signal.aborted) setView({ ...idle, phase: "failed" });
      }
    }
    void load();
    const leave = () => { if (document.hidden) stop(position.current); };
    document.addEventListener("visibilitychange", leave);
    return () => {
      document.removeEventListener("visibilitychange", leave);
      controller.abort();
      clear();
      sound.current = null;
      void context?.close().catch(() => {});
    };
  }, [lines, retry, clear, stop, initial]);

  function play(range: Range, settings: Settings, elapsed = 0) {
    const audio = sound.current;
    const slices = plan(starts, range, settings);
    if (!audio || !slices.length) return;
    clear();
    const token = generation.current;
    const { context, buffer } = audio;
    const rate = settings.rate;
    const schedule = async () => {
      if (context.state !== "running") await context.resume();
      if (generation.current !== token) return;
      const origin = context.currentTime + 0.015 - elapsed;
      for (const part of slices) {
        if (part.soundEnd <= elapsed) continue;
        const node = context.createBufferSource();
        node.buffer = buffer;
        node.playbackRate.value = rate;
        node.connect(context.destination);
        const offset = part.start + Math.max(0, elapsed - part.at) * rate;
        node.start(origin + Math.max(elapsed, part.at), offset, part.end - offset);
        nodes.current.push(node);
      }
      // Audio runs on its own clock. Limit React updates even on high refresh displays.
      let lastPaint = -1;
      function tick() {
        if (token !== generation.current) return;
        const now = Math.max(elapsed, context.currentTime - origin);
        if (now - lastPaint < 1 / 25) {
          raf.current = requestAnimationFrame(tick);
          return;
        }
        lastPaint = now;
        const next = frame(slices, now, rate);
        if (!next) {
          clear();
          position.current = range.b;
          setView({ ...idle, phase: "done", position: range.b, turn: settings.repeat });
          return;
        }
        position.current = next.position;
        setView(next);
        raf.current = requestAnimationFrame(tick);
      }
      resume.current = () => {
        const when = Math.max(elapsed, context.currentTime - origin);
        clear();
        resume.current = () => play(range, settings, when);
        setView(v => ({ ...v, phase: "paused" }));
      };
      tick();
    };
    void schedule().catch(() => {
      if (generation.current !== token) return;
      clear();
      setView({ ...idle, phase: "failed" });
    });
  }

  return {
    ...view, starts, duration: starts.at(-1) ?? 0, playing: ["play", "echo", "gap"].includes(view.phase),
    play, toggle: () => resume.current?.(), stop,
    reload: () => {
      clear();
      setStarts([]);
      setView({ ...idle, phase: "loading" });
      reload(n => n + 1);
    },
  };
}
