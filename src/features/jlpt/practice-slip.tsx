"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { jlptGroupLabels } from "../quiz/model";
import { bankVersion, forms } from "./forms";
import type { options, Selection } from "./catalog";
import { SpeakerCheck } from "./speaker-check";
import styles from "./bank.module.css";

type Props = {
  s: Selection;
  data: ReturnType<typeof options>;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  set: (s: Selection) => void;
};

export function PracticeSlip({ s, data, busy, setBusy, set }: Props) {
  const tr = useI18n();
  const heading = s.form ? tr(forms[s.form].vi) : s.skill ? tr(jlptGroupLabels[s.skill]) : tr("Tổng hợp");
  return (
    <aside className={styles.slip}>
      <div className={styles.ink}>
        <div>
          <p>{tr("Bài luyện tập rút gọn {0}.", s.level)}</p>
          <h2>{heading}</h2>
        </div>
        <span aria-hidden lang="ja">練習</span>
      </div>
      <div className="grid gap-4 p-5">
        <label>{tr("Chủ đề")}
          <select value={s.topic} disabled={busy || !data.topics.length} onChange={(e) => set({ ...s, topic: e.target.value })}>
            <option value="">{tr("Tất cả chủ đề")}</option>
            {data.topics.map((topic) => <option key={topic} value={topic}>{tr(topic)}</option>)}
          </select>
        </label>
        <label>{tr("Số câu")}
          <select value={s.count} disabled={busy || !data.available} onChange={(e) => set({ ...s, count: Number(e.target.value) })}>
            {Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{tr("{0} câu", i + 1)}</option>)}
          </select>
        </label>
        <div aria-live="polite" className="border-t border-dashed border-line pt-3 text-sm">
          <p className="font-semibold">{tr("{0} câu phù hợp", data.available)}</p>
          {data.available > 0 && data.fit < s.count && <p className="mt-1 text-muted">
            {data.available > data.fit
              ? tr("Giữ nguyên cụm câu chung ngữ liệu. Hãy chọn số câu khác hoặc đổi bộ lọc.")
              : tr("Còn thiếu {0} câu. Bạn có thể chọn bài ngắn hơn.", s.count - data.fit)}
          </p>}
        </div>
        {data.form.some((r) => r.skill === "listening" && (!s.topic || s.topic === r.topic)) && <SpeakerCheck />}
        <Start key={JSON.stringify(s)} s={s} data={data} busy={busy} setBusy={setBusy} />
        <p className="text-sm leading-relaxed text-muted">{tr("Không phải đề thi JLPT chính thức. Kết quả chỉ báo số câu đúng và tỷ lệ luyện tập nội bộ.")}</p>
      </div>
    </aside>
  );
}

function Start({ s, data, busy, setBusy }: Omit<Props, "set">) {
  const tr = useI18n();
  const router = useRouter();
  const request = useRef("");
  const [error, setError] = useState("");
  const [short, setShort] = useState<number | null>(null);

  async function start() {
    if (busy) return;
    setBusy(true);
    setError("");
    request.current ||= crypto.randomUUID();
    try {
      const res = await fetch("/api/v1/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "jlpt", bank_version: bankVersion, level: s.level,
          jlpt_group: s.skill || undefined, form: s.form || undefined, topic: s.topic || undefined,
          count: short ?? s.count, request_id: request.current,
        }),
      });
      const body = await res.json().catch(() => null);
      if (res.status === 409 && body?.code === "INSUFFICIENT_QUESTIONS" && body.available > 0) {
        setShort(body.available);
        request.current = "";
      } else if (res.ok && body?.attempt_id) {
        router.push("/luyen-tap/" + body.attempt_id);
        return;
      } else {
        setError(body?.code === "NO_QUESTIONS"
          ? tr("Chưa có câu hỏi đã duyệt phù hợp với bộ lọc hiện tại.")
          : tr("Chưa tạo được bài luyện. Hãy thử lại."));
      }
    } catch {
      setError(tr("Mất kết nối. Hãy thử lại."));
    }
    setBusy(false);
  }

  return (
    <div className="grid gap-2">
      {short !== null && <p role="status" className="text-sm text-accent">
        {tr("Có thể ghép {0} trên {1} câu đã chọn.", short, s.count)}
      </p>}
      <Button disabled={busy || !data.fit} onClick={() => void start()}>
        <Play />
        {busy ? tr("Đang tạo…") : short === null ? tr("Bắt đầu luyện {0} rút gọn", s.level) : tr("Làm {0} câu hiện có", short)}
      </Button>
      {error && <p role="alert" className="text-sm text-accent">{error}</p>}
    </div>
  );
}
