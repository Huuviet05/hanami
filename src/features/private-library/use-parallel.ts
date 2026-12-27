"use client";

import { useEffect, useRef, useState } from "react";
import { clampTime, clockAt, companionTime, type ClockAnchor } from "./parallel-time";

type State = "off" | "manual" | "playing" | "paused" | "waiting" | "ad";

function signal(channel: string, type: "leave" | "join" | "seek", ms?: number) {
  window.postMessage({ source: "hanami-lesson", channel, type, ms }, location.origin);
}

// The parallel clock previews subtitles only. It never writes to the library.
export function useParallel(id: string | null, duration: number, position: number, setPosition: (at: number) => void) {
  const [state, setState] = useState<State>("off");
  const [channel, setChannel] = useState("");
  const [installed, setInstalled] = useState(false);
  const [anchor, setAnchor] = useState<ClockAnchor | null>(null);
  const [speed, setSpeed] = useState(1);
  const [message, setMessage] = useState("");
  const pending = useRef<{ at: number; until: number } | null>(null);
  const enabled = state !== "off";
  const linked = enabled && state !== "manual";
  useEffect(() => {
    if (!anchor) return;
    const interval = window.setInterval(() => {
      const ms = clockAt(anchor, performance.now(), duration);
      setPosition(ms);
      if (ms === duration) setAnchor(null);
    }, 100);
    return () => window.clearInterval(interval);
  }, [anchor, duration, setPosition]);

  useEffect(() => {
    if (!channel) return;
    let last = 0;
    function receive(event: MessageEvent) {
      if (event.source !== window || event.origin !== location.origin) return;
      const data = companionTime(event.data, channel, duration);
      if (!data) return;
      if (data.type === "installed") {
        setInstalled(true);
        return;
      }
      if (data.type === "closed") {
        last = 0;
        pending.current = null;
        setState("manual");
        setMessage("Đã ngắt kết nối với YouTube.");
        return;
      }
      if (data.type !== "clock") return;
      last = performance.now();
      setAnchor(null);
      if (data.state === "waiting" || data.state === "ad") {
        setState(data.state);
        return;
      }
      if (pending.current && last < pending.current.until && Math.abs(data.ms - pending.current.at) > 1250) return;
      pending.current = null;
      setState(data.state);
      setMessage("");
      setPosition(data.ms);
    }
    const ready = () => signal(channel, "join");
    window.addEventListener("message", receive);
    window.addEventListener("pageshow", ready);
    ready();
    const timeout = window.setInterval(() => {
      if (last && performance.now() - last > 6000) {
        last = 0;
        setChannel("");
        pending.current = null;
        setState("manual");
        setMessage("Mất tín hiệu từ YouTube. Bạn có thể căn giờ bằng tay.");
      }
    }, 1000);
    return () => {
      window.removeEventListener("message", receive);
      window.removeEventListener("pageshow", ready);
      window.clearInterval(timeout);
      signal(channel, "leave");
    };
  }, [channel, duration, setPosition]);

  function join() {
    setMessage("");
    setAnchor(null);
    pending.current = null;
    setState("manual");
    const key = id + ":" + crypto.randomUUID();
    setChannel(key);
    return key.slice(12);
  }
  function unlink() {
    setAnchor(null);
    pending.current = null;
    setChannel("");
    setState("manual");
    setMessage("Đã ngắt đồng bộ. Bấm Chạy phụ đề khi video phát.");
  }
  function exit() {
    setAnchor(null);
    setInstalled(false);
    setChannel("");
    setState("off");
    setMessage("");
    pending.current = null;
  }
  function seek(value: number) {
    const ms = clampTime(value, duration);
    setPosition(ms);
    if (linked) {
      pending.current = { at: ms, until: performance.now() + 3000 };
      signal(channel, "seek", ms);
    }
    if (anchor) setAnchor({ at: ms, since: performance.now(), rate: speed });
  }
  function toggle() {
    if (anchor) {
      setPosition(clockAt(anchor, performance.now(), duration));
      setAnchor(null);
    } else if (position < duration) {
      setMessage("");
      setAnchor({ at: position, since: performance.now(), rate: speed });
    }
  }
  function changeSpeed(rate: number) {
    const now = performance.now();
    setSpeed(rate);
    if (anchor) setAnchor({ at: clockAt(anchor, now, duration), since: now, rate });
  }
  return {
    enabled,
    linked,
    state,
    installed,
    message,
    running: !!anchor,
    speed,
    join,
    unlink,
    exit,
    seek,
    toggle,
    changeSpeed,
  };
}
