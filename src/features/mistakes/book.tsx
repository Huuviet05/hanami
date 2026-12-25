"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, CircleMinus, CircleX, NotebookPen, Play, RotateCcw } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Editor } from "@/features/cards/editor";
import { ParticleBreakdown } from "@/features/quiz/result";
import { ReportContentButton } from "@/features/reports/report-dialog";
import {
  formatDateTime,
  isJapaneseText,
  mistakeStatusLabels,
  skillLabel,
  type MistakeList,
  type MistakeStatus,
} from "@/features/quiz/model";

const statusTabs: ("" | MistakeStatus)[] = ["", "needs_review", "consolidating", "resolved"];

export function MistakeBook({ initial }: { initial: MistakeList }) {
  const router = useRouter();
  const [data, setData] = useState(initial);
  const [status, setStatus] = useState<"" | MistakeStatus>("");
  const [skill, setSkill] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function applyFilter(nextStatus: "" | MistakeStatus, nextSkill: string) {
    setStatus(nextStatus);
    setSkill(nextSkill);
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (nextStatus) params.set("status", nextStatus);
      if (nextSkill) params.set("skill", nextSkill);
      const res = await fetch("/api/v1/mistakes?" + params.toString(), { cache: "no-store" });
      if (!res.ok) throw Error();
      const fresh = (await res.json()) as MistakeList;
      setData(fresh);
      setSelected((prev) => prev.filter((id) => fresh.items.some((item) => item.id === id)));
    } catch {
      setError("Chưa tải được danh sách lỗi theo bộ lọc.");
    } finally {
      setLoading(false);
    }
  }

  function toggle(id: string) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function selectNeedsReview() {
    setSelected(data.items.filter((item) => item.status === "needs_review").map((item) => item.id));
  }

  async function startRetry() {
    if (busy || selected.length === 0) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "mistake",
          mistake_ids: selected,
          request_id: crypto.randomUUID(),
        }),
      });
      const body = (await res.json().catch(() => null)) as { attempt_id?: string; message_vi?: string } | null;
      if (!res.ok || !body?.attempt_id) {
        setError(body?.message_vi ?? "Chưa tạo được lượt luyện lại.");
        return;
      }
      router.push("/luyen-tap/" + body.attempt_id);
    } catch {
      setError("Mất kết nối. Hãy thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const totalAll = data.counts.needs_review + data.counts.consolidating + data.counts.resolved;

  return (
    <div className="grid gap-6">
      <div className="result-metrics">
        <div className="result-metric" data-tone="accent">
          <strong>{data.counts.needs_review}</strong>
          <span>Cần ôn</span>
        </div>
        <div className="result-metric" data-tone="blue">
          <strong>{data.counts.consolidating}</strong>
          <span>Đang củng cố</span>
        </div>
        <div className="result-metric" data-tone="success">
          <strong>{data.counts.resolved}</strong>
          <span>Đã khắc phục</span>
        </div>
        <div className="result-metric">
          <strong>{totalAll}</strong>
          <span>Tổng mục lỗi</span>
        </div>
      </div>

      <section className="surface grid gap-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="filter-tabs" role="group" aria-label="Lọc theo trạng thái lỗi">
            {statusTabs.map((s) => (
              <button
                key={s || "all"}
                type="button"
                className="filter-tab"
                aria-pressed={status === s}
                onClick={() => void applyFilter(s, skill)}
              >
                {s === ""
                  ? `Tất cả (${totalAll})`
                  : `${mistakeStatusLabels[s]} (${data.counts[s]})`}
              </button>
            ))}
          </div>

          {data.skills.length > 0 && (
            <label className="setup-field min-w-44">
              <span className="sr-only">Lọc theo kỹ năng</span>
              <select value={skill} onChange={(e) => void applyFilter(status, e.target.value)}>
                <option value="">Tất cả kỹ năng</option>
                {data.skills.map((sk) => (
                  <option key={sk} value={sk}>
                    {skillLabel(sk)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="small" onClick={selectNeedsReview}>
              Chọn câu cần ôn
            </Button>
            {selected.length > 0 && (
              <Button type="button" variant="ghost" size="small" onClick={() => setSelected([])}>
                Bỏ chọn ({selected.length})
              </Button>
            )}
          </div>
          <Button type="button" disabled={busy || selected.length === 0} onClick={() => void startRetry()}>
            <Play />
            {busy ? "Đang tạo…" : `Luyện lại (${selected.length} câu)`}
          </Button>
        </div>

        {error && (
          <p role="alert" className="text-sm text-accent">
            {error}
          </p>
        )}

        {loading ? (
          <p role="status" className="py-8 text-center text-sm text-muted">
            Đang tải sổ lỗi…
          </p>
        ) : data.items.length === 0 ? (
          <div className="grid justify-items-center gap-3 py-10 text-center">
            <NotebookPen className="text-accent" size={32} />
            <h2>{totalAll === 0 ? "Sổ lỗi đang trống" : "Không có lỗi khớp bộ lọc"}</h2>
            <p className="max-w-md text-sm text-muted">
              {totalAll === 0
                ? "Các câu trả lời sai hoặc bỏ trống khi nộp bài sẽ tự động xuất hiện tại đây để bạn xem lời giải và luyện lại."
                : "Thử chuyển trạng thái khác hoặc xóa bộ lọc kỹ năng."}
            </p>
            {totalAll === 0 ? (
              <Link href="/luyen-tap" className={buttonVariants({ variant: "soft" })}>
                Bắt đầu luyện tập
              </Link>
            ) : (
              <Button type="button" variant="outline" onClick={() => void applyFilter("", "")}>
                <RotateCcw />
                Xóa bộ lọc
              </Button>
            )}
          </div>
        ) : (
          <div>
            {data.items.map((item) => {
              const checked = selected.includes(item.id);
              const pickedLabel = item.last_selected_option_id
                ? item.choices[item.last_selected_option_id]
                : null;
              const correctLabel = item.choices[item.correct_option_id];
              return (
                <article className="mistake-row" key={item.id}>
                  <label className="mistake-check">
                    <input
                      type="checkbox"
                      aria-label={`Chọn câu ${item.question_code} để luyện lại`}
                      checked={checked}
                      onChange={() => toggle(item.id)}
                    />
                  </label>
                  <div className="grid min-w-0 gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="status-badge" data-tone={item.status}>
                        {item.status === "resolved" ? (
                          <CheckCircle2 size={14} />
                        ) : item.status === "consolidating" ? (
                          <CircleMinus size={14} />
                        ) : (
                          <CircleX size={14} />
                        )}
                        {mistakeStatusLabels[item.status]} · {item.correct_day_streak}/2 ngày
                      </span>
                      {item.last_outcome === "blank" && (
                        <span className="status-badge" data-tone="blank">
                          <CircleMinus size={14} />
                          Bỏ trống
                        </span>
                      )}
                      <span className="text-xs text-muted">
                        Sai {item.wrong_count} lần · {formatDateTime(item.last_wrong_at, data.timezone)}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold leading-snug">{item.prompt}</h3>
                    {item.prompt_ja && (
                      <p lang="ja" className="text-lg">
                        {item.prompt_ja}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-muted">
                        Nguồn: {item.source_label} · {item.level} · {skillLabel(item.skill)} · Mã{" "}
                        {item.question_code}
                      </p>
                      {!item.removed && (
                        <ReportContentButton
                          contentType="question"
                          contentId={item.question_code}
                          lessonId={item.source_lesson_id ?? null}
                          lessonRevisionId={item.lesson_revision_id ?? null}
                          questionRevisionId={item.question_revision_id ?? null}
                          contentVersion={item.content_version ?? 1}
                          defaultReason="wrong_explanation"
                          label="Báo lỗi"
                        />
                      )}
                    </div>

                    {item.removed ? (
                      <p className="removed-notice">
                        {item.removed_notice_vi ??
                          "Nội dung câu hỏi đã được gỡ khỏi hệ thống. Lịch sử khắc phục được bảo lưu."}
                      </p>
                    ) : (
                    <details className="mt-1 rounded-xl bg-soft p-3">
                      <summary className="min-h-11 py-2 text-sm font-semibold text-accent">
                        Mở lại lời giải
                      </summary>
                      <div className="grid gap-2 pt-2 text-sm">
                        <p>
                          <span className="text-muted">Lựa chọn đã nộp: </span>
                          {item.last_outcome === "blank" || !pickedLabel ? (
                            <strong className="text-ink-blue">Bỏ trống</strong>
                          ) : (
                            <strong lang={isJapaneseText(pickedLabel) ? "ja" : "vi"}>{pickedLabel}</strong>
                          )}
                        </p>
                        <p>
                          <span className="text-muted">Đáp án đúng: </span>
                          <strong className="text-success" lang={isJapaneseText(correctLabel ?? "") ? "ja" : "vi"}>
                            {correctLabel}
                          </strong>
                        </p>
                        {item.particle && (
                          <ParticleBreakdown
                            particle={item.particle}
                            picked={item.last_selected_option_id}
                            choices={item.choices}
                            correctId={item.correct_option_id}
                          />
                        )}
                        <p className="leading-6 text-muted">{item.explanation_vi}</p>
                        {item.sense_snapshot && (
                          <div className="mt-2 border-t pt-3">
                            <p className="text-xs font-semibold text-muted">Từ vựng liên kết</p>
                            <p className="mt-1">
                              <strong lang="ja">{item.sense_snapshot.surface}</strong>{" "}
                              <span lang="ja" className="text-accent">
                                ({item.sense_snapshot.reading})
                              </span>{" "}
                              — {item.sense_snapshot.gloss_vi}
                            </p>
                            <Editor
                              source={{
                                word: {
                                  sense_id: item.sense_snapshot.sense_id,
                                  surface: item.sense_snapshot.surface,
                                  reading: item.sense_snapshot.reading,
                                  gloss_vi: item.sense_snapshot.gloss_vi,
                                  part_of_speech: item.sense_snapshot.part_of_speech,
                                  example_ja: item.sense_snapshot.example_ja,
                                  example_vi: item.sense_snapshot.example_vi,
                                },
                                mistakeId: item.id,
                                questionCode: item.question_code,
                                sourceLabel: item.source_label,
                              }}
                            />
                            {item.saved_note_id && (
                              <Link href="/bo-the" className="ml-3 inline-flex min-h-11 items-center text-sm text-accent underline">
                                Xem trong Bộ thẻ
                              </Link>
                            )}
                          </div>
                        )}
                      </div>
                    </details>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
