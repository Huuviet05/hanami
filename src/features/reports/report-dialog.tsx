"use client";

import { localizedError } from "@/i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Flag, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { SaveStatusBadge, type SaveStatusKind } from "@/features/sync/save-status";
import {
  contentTypeLabels,
  reasonLabels,
  reportReasons,
  type ReportContentType,
  type ReportReason,
} from "./model";

export function ReportContentButton({
  contentType,
  contentId,
  lessonId,
  lessonRevisionId,
  questionRevisionId,
  contentVersion = 1,
  label = "Báo lỗi học liệu",
  defaultReason = "wrong_reading",
  className,
}: {
  contentType: ReportContentType;
  contentId: string;
  lessonId?: string | null;
  lessonRevisionId?: string | null;
  questionRevisionId?: string | null;
  contentVersion?: number;
  label?: string;
  defaultReason?: ReportReason;
  className?: string;
}) {
  const tr = useI18n();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>(defaultReason);
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState<SaveStatusKind | null>(null);
  const [result, setResult] = useState<{ code: string; duplicate: boolean } | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "saving") return;
    setStatus("saving");
    setErrorMsg("");
    try {
      const res = await fetch("/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content_type: contentType,
          content_id: contentId,
          lesson_id: lessonId ?? null,
          lesson_revision_id: lessonRevisionId ?? null,
          question_revision_id: questionRevisionId ?? null,
          content_version: contentVersion,
          reason,
          description: description.trim(),
        }),
      });
      const body = (await res.json().catch(() => null)) as
        | { report_code?: string; duplicate?: boolean; message_vi?: string }
        | null;
      if (!res.ok || !body?.report_code) {
        setStatus(res.status === 429 ? "error" : "unconfirmed");
        setErrorMsg(body?.message_vi ?? "Chưa gửi được báo lỗi. Bạn có thể thử lại.");
        return;
      }
      setStatus("saved");
      setResult({ code: body.report_code, duplicate: Boolean(body.duplicate) });
    } catch {
      setStatus("offline");
      setErrorMsg("Mất kết nối. Báo lỗi chưa được xác nhận.");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="small"
        className={className}
        onClick={() => {
          setResult(null);
          setStatus(null);
          setErrorMsg("");
          setDescription("");
          setReason(defaultReason);
          setOpen(true);
        }}
      >
        <Flag size={15} />
        {tr(label)}
      </Button>
      <Dialog
        open={open}
        title={tr("Báo lỗi học liệu")}
        onClose={() => {
          if (status !== "saving") setOpen(false);
        }}
      >
        {result ? (
          <div className="grid gap-4">
            <div className="flex items-start gap-3 rounded-xl bg-soft p-4">
              <CheckCircle2 className="mt-0.5 text-success" size={22} />
              <div className="grid gap-1 text-sm">
                <strong>
                  {result.duplicate
                    ? tr("Báo lỗi này đã được ghi nhận trước đó")
                    : tr("Đã tiếp nhận báo lỗi học liệu")}
                </strong>
                <p>
                  {tr("Mã theo dõi:")} <strong className="tabular">{result.code}</strong>
                </p>
                <p className="text-muted">
                  {tr("Ban biên tập sẽ kiểm tra đúng phiên bản")} {contentVersion} {tr("của")}{" "}
                  {tr(contentTypeLabels[contentType]).toLowerCase()} ({contentId}).
                </p>
              </div>
            </div>
            <Button type="button" onClick={() => setOpen(false)}>
              {tr("Đóng")}
            </Button>
          </div>
        ) : (
          <form className="account grid gap-4" onSubmit={submit}>
            <p className="text-sm text-muted">
              {tr("Nội dung:")} <strong className="text-foreground">{tr(contentTypeLabels[contentType])}</strong> {tr("· Mã")}{" "}
              <code>{contentId}</code> {tr("· Bản")} {contentVersion}
              {lessonId ? ` · ${lessonId}` : ""}
            </p>
            <label className="setup-field">
              {tr("Lý do báo lỗi")}
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as ReportReason)}
                required
              >
                {reportReasons.map((r) => (
                  <option key={r} value={r}>
                    {tr(reasonLabels[r])}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Mô tả bổ sung (tùy chọn)")}
              <textarea
                className="ops-textarea"
                rows={3}
                maxLength={1000}
                placeholder={tr("Ghi ngắn gọn chỗ sai bạn thấy…")}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <p className="flex items-start gap-2 rounded-xl bg-sky p-3 text-xs leading-5 text-ink-blue">
              <ShieldCheck size={16} className="mt-0.5" />
              {tr("Hệ thống không tự động đính kèm email, ghi chú riêng, đáp án cá nhân, token hoặc bản ghi âm.")}
            </p>
            {status && status !== "saved" && (
              <SaveStatusBadge status={status} detail={errorMsg ? localizedError(tr, errorMsg) : undefined} />
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" disabled={status === "saving"} onClick={() => setOpen(false)}>
                {tr("Hủy")}
              </Button>
              <Button type="submit" disabled={status === "saving"}>
                {status === "saving" ? tr("Đang gửi…") : tr("Gửi báo lỗi")}
              </Button>
            </div>
          </form>
        )}
      </Dialog>
    </>
  );
}
