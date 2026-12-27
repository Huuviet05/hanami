"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Grid2X2, Info, Play } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { jlptGroupLabels, type BankCountResult, type JlptGroup, type PracticeOverview } from "./model";

const groups: ("" | JlptGroup)[] = ["", "vocab", "grammar", "reading", "listening"];
const counts = [5, 10] as const;

export function JlptSetup({ overview }: { overview: PracticeOverview }) {
  const tr = useI18n();
  const router = useRouter();
  const [group, setGroup] = useState<"" | JlptGroup>("");
  const [topic, setTopic] = useState("");
  const [count, setCount] = useState<5 | 10>(5);
  const [available, setAvailable] = useState(overview.jlpt_n5.total);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [insufficient, setInsufficient] = useState<{ available: number; requested: number } | null>(null);
  const queryKey = `${group}|${topic}`;
  const [loadedKey, setLoadedKey] = useState(queryKey);
  const loadingCount = loadedKey !== queryKey;

  const n5Topics = [...new Set(overview.topics.filter((t) => t.level === "N5").map((t) => t.topic))];

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ mode: "jlpt", level: "N5" });
    if (group) params.set("jlpt_group", group);
    if (topic) params.set("topic", topic);
    fetch("/api/v1/attempts/bank?" + params.toString(), { signal: controller.signal, cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) return;
        const data = (await r.json()) as BankCountResult;
        setAvailable(data.available);
        setLoadedKey(queryKey);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadedKey(queryKey);
      });
    return () => controller.abort();
  }, [group, topic, queryKey]);

  async function start(allowFewer = false) {
    if (busy) return;
    setBusy(true);
    setError("");
    setInsufficient(null);
    try {
      const res = await fetch("/api/v1/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "jlpt",
          level: "N5",
          ...(group ? { jlpt_group: group } : {}),
          ...(topic ? { topic } : {}),
          count,
          allow_fewer: allowFewer,
          request_id: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { attempt_id?: string; code?: string; available?: number; requested?: number; message_vi?: string }
        | null;
      if (res.status === 409 && body?.code === "INSUFFICIENT_QUESTIONS") {
        setInsufficient({ available: body.available ?? available, requested: body.requested ?? count });
        return;
      }
      if (!res.ok || !body?.attempt_id) {
        setError(body?.message_vi ?? tr("Chưa tạo được bài luyện JLPT N5."));
        return;
      }
      router.push("/luyen-tap/" + body.attempt_id);
    } catch {
      setError("Mất kết nối. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6">
      <div className="quiz-banner" role="note">
        <p className="flex items-start gap-2">
          <Info size={18} className="mt-0.5 text-ink-blue" />
          <span>
            <strong>{tr("Bài luyện tập rút gọn N5.")}</strong> {tr("Đây không phải đề thi JLPT đầy đủ. Kết quả chỉ thống kê số câu đúng và tỷ lệ luyện tập nội bộ, không quy đổi sang điểm chuẩn hóa JLPT chính thức.")}
          </span>
        </p>
      </div>

      <section className="surface grid gap-5 p-5 sm:p-7">
        <div>
          <h2>{tr("Chọn phần luyện tập N5")}</h2>
          <p className="mt-1 text-sm text-muted">
            {tr("Câu hỏi được gắn nhãn cấp N5 và nhóm kỹ năng từ ngân hàng đã xuất bản.")}
          </p>
        </div>

        <div className="grid gap-2 sm:grid-cols-5">
          {groups.map((g) => {
            const qty = g === "" ? overview.jlpt_n5.total : overview.jlpt_n5[g];
            return (
              <button
                key={g || "all"}
                type="button"
                className="kana-row-chip"
                aria-pressed={group === g}
                onClick={() => {
                  setGroup(g);
                  setInsufficient(null);
                }}
              >
                <span>{g === "" ? tr("Tổng hợp N5") : tr(jlptGroupLabels[g])}</span>
                <small>{qty} {tr("câu")}</small>
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="setup-field grid content-start gap-2">
            {tr("Chủ đề (tùy chọn)")}
            <select
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                setInsufficient(null);
              }}
            >
              <option value="">{tr("Tất cả chủ đề")}</option>
              {n5Topics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <div className="grid content-start gap-2">
            <p className="text-sm font-semibold">{tr("Số câu rút gọn")}</p>
            <div className="grid grid-cols-2 gap-2">
              {counts.map((n) => (
                <Button
                  key={n}
                  type="button"
                  variant={count === n ? "soft" : "outline"}
                  aria-pressed={count === n}
                  onClick={() => setCount(n)}
                >
                  {n} {tr("câu")}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <p role="status" className="text-sm text-muted">
            {loadingCount ? tr("Đang kiểm tra kho N5…") : tr("Có {0} câu N5 phù hợp.", available)}
          </p>
          <Button type="button" disabled={busy || available === 0} onClick={() => void start(false)}>
            <Play />
            {busy ? tr("Đang tạo…") : tr("Bắt đầu luyện N5 rút gọn")}
          </Button>
        </div>

        {insufficient && (
          <div role="alert" className="grid gap-3 rounded-xl bg-tint p-4 text-sm">
            <p className="flex items-start gap-2 text-accent">
              <AlertCircle size={18} className="mt-0.5" />
              <span>
                {tr("Chỉ có")} {insufficient.available} {tr("câu N5 hợp lệ (bạn chọn")} {insufficient.requested} {tr("câu).")}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={busy} onClick={() => void start(true)}>
                {tr("Làm")} {insufficient.available} {tr("câu hiện có")}
              </Button>
              <Button type="button" variant="outline" onClick={() => setInsufficient(null)}>
                {tr("Đổi lựa chọn")}
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p role="alert" className="text-sm text-accent">
            {tr(error)}
          </p>
        )}

        {!loadingCount && available === 0 && (
          <div className="rounded-xl bg-soft p-5">
            <p className="font-semibold">{tr("Chưa có câu hỏi N5 cho phần này")}</p>
            <p className="mt-1 text-sm text-muted">
              {tr("Chọn nhóm khác hoặc luyện nhận mặt chữ Hiragana / Katakana trong lúc chờ học liệu được duyệt.")}
            </p>
            <Link href="/bang-chu?tab=luyen" className={buttonVariants({ variant: "soft", className: "mt-4" })}>
              <Grid2X2 />
              {tr("Luyện bảng chữ")}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}
