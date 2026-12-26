"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Settings2 } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { preferences, type Preferences } from "./model";
import { availableTime, rubyParts } from "./text";
import { changePreferences } from "./actions";

const Context = createContext(preferences.parse({}));
export const useReading = () => useContext(Context);
export function Japanese({ surface, reading }: { surface: string; reading?: string }) {
  const { furigana } = useReading();
  if (!furigana || !reading || !/[一-龯々]/.test(surface)) return <span lang="ja">{surface}</span>;
  const { base, kana, suffix } = rubyParts(surface, reading);
  return (
    <span lang="ja">
      <ruby>
        {base}
        <rt>{kana}</rt>
      </ruby>
      {suffix}
    </span>
  );
}
export function useActivity() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let tick = Date.now(),
      input = tick;
    const interact = () => {
      const now = Date.now();
      if (now - input > 60000) tick = now;
      input = now;
    };
    const visibility = () => {
      tick = Date.now();
    };
    const events = ["pointerdown", "keydown", "wheel", "touchmove"];
    events.forEach((e) => window.addEventListener(e, interact, { passive: true }));
    document.addEventListener("visibilitychange", visibility);
    const interval = setInterval(() => {
      const now = Date.now();
      // Web Audio schedules decoded lesson clips without an HTMLAudioElement.
      const playing = !!document.querySelector('[data-study-playing="true"]') || Array.from(document.querySelectorAll("audio")).some(
        (a) => !a.paused && !a.ended && a.readyState >= 2,
      );
      const seconds = availableTime(now, input, tick, !document.hidden, playing);
      tick = now;
      if (seconds)
        void fetch("/api/hoat-dong", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(seconds),
        })
          .then((r) => setFailed(!r.ok))
          .catch(() => setFailed(true));
    }, 15000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, interact));
      document.removeEventListener("visibilitychange", visibility);
      clearInterval(interval);
    };
  }, []);
  return failed;
}
export function Workspace({
  initial,
  title,
  eyebrow,
  children,
}: {
  initial: Preferences;
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  const [prefs, setPrefs] = useState(initial);
  const [edit, setEdit] = useState<Preferences | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const offline = useActivity();
  async function save() {
    if (!edit || busy) return;
    setBusy(true);
    const ok = await changePreferences(edit).catch(() => false);
    setBusy(false);
    setError(!ok);
    if (ok) {
      setPrefs(edit);
      setEdit(null);
    }
  }
  return (
    <Context.Provider value={prefs}>
      <div className={"learning scale-" + prefs.font_scale}>
        <div className="mb-6 flex items-center justify-between gap-3">
          <div>
            <p className="kicker">{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <Button
            variant="outline"
            size="small"
            aria-label="Tùy chọn chữ Nhật"
            onClick={() => {
              setError(false);
              setEdit(prefs);
            }}
          >
            <Settings2 />
            <span className="max-sm:hidden">Chữ Nhật</span>
          </Button>
        </div>
        {offline && (
          <p role="alert" className="mb-3 text-sm text-accent">
            Chưa ghi được thời gian học. Đang thử kết nối lại.
          </p>
        )}
        {children}
        <Dialog
          open={!!edit}
          title="Tùy chọn chữ Nhật"
          onClose={() => {
            if (!busy) setEdit(null);
          }}
        >
          {edit && (
            <div className={"learning grid gap-4 scale-" + edit.font_scale}>
              {(["furigana", "romaji"] as const).map((k) => (
                <label key={k} className="flex min-h-11 items-center justify-between gap-2 border-b">
                  {k === "furigana" ? "Cách đọc trên kanji" : "Rōmaji trên bảng chữ"}
                  <input
                    className="size-5 accent-primary"
                    type="checkbox"
                    checked={edit[k]}
                    disabled={busy}
                    onChange={() => setEdit({ ...edit, [k]: !edit[k] })}
                  />
                </label>
              ))}
              <fieldset>
                <legend className="mb-3">Cỡ chữ Nhật</legend>
                <div className="flex gap-2">
                  {(["normal", "large", "extra"] as const).map((v, i) => (
                    <Button
                      key={v}
                      size="small"
                      variant={edit.font_scale === v ? "soft" : "outline"}
                      aria-pressed={edit.font_scale === v}
                      disabled={busy}
                      onClick={() => setEdit({ ...edit, font_scale: v })}
                    >
                      {["Chuẩn", "Lớn", "Rất lớn"][i]}
                    </Button>
                  ))}
                </div>
              </fieldset>
              <p className="text-sm text-muted">
                Áp dụng trên các thiết bị của bạn. Bài kiểm tra luôn ẩn gợi ý.
              </p>
              {error && (
                <p role="alert" className="text-accent">
                  Chưa lưu được. Hãy thử lại.
                </p>
              )}
              <Button onClick={save} disabled={busy}>
                {busy ? "Đang lưu…" : "Lưu tùy chọn"}
              </Button>
            </div>
          )}
        </Dialog>
      </div>
    </Context.Provider>
  );
}
