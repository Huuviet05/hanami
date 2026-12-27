"use client";
import { useI18n } from "@/i18n/client";
import { AlertTriangle, CloudCheck, CloudOff, Loader2, RefreshCw, RotateCcw, Save } from "lucide-react";
import { Button } from "@/components/ui/button";

export type SaveStatusKind =
  | "saved"
  | "saving"
  | "unsaved"
  | "offline"
  | "unconfirmed"
  | "retrying"
  | "conflict"
  | "error";

const labels: Record<SaveStatusKind, string> = {
  saved: "Đã lưu",
  saving: "Đang lưu…",
  unsaved: "Chưa lưu",
  offline: "Mất kết nối",
  unconfirmed: "Chưa xác nhận kết quả",
  retrying: "Đang thử lại…",
  conflict: "Xung đột dữ liệu",
  error: "Chưa lưu được",
};

export function SaveStatusBadge({
  status,
  detail,
  incidentCode,
  onRetry,
  retryLabel = "Thử lại",
  onReload,
  reloadLabel = "Tải lại",
}: {
  status: SaveStatusKind;
  detail?: string;
  incidentCode?: string | null;
  onRetry?: () => void;
  retryLabel?: string;
  onReload?: () => void;
  reloadLabel?: string;
}) {
  const tr = useI18n();
  const isAlert =
    status === "offline" || status === "unconfirmed" || status === "conflict" || status === "error";
  const tone =
    status === "saved"
      ? "saved"
      : status === "saving" || status === "retrying"
        ? "busy"
        : status === "unsaved" || status === "conflict" || status === "unconfirmed"
          ? "warn"
          : "error";

  return (
    <span
      className="save-status"
      data-tone={tone}
      role={isAlert ? "alert" : "status"}
      aria-live={isAlert ? "assertive" : "polite"}
    >
      {status === "saved" && <CloudCheck size={16} />}
      {(status === "saving" || status === "retrying") && (
        <Loader2 size={15} className="motion-safe:animate-spin" />
      )}
      {status === "unsaved" && <Save size={15} />}
      {(status === "offline" || status === "error") && <CloudOff size={15} />}
      {(status === "unconfirmed" || status === "conflict") && <AlertTriangle size={15} />}
      <span>
        {tr(labels[status])}
        {detail ? (detail.startsWith("(") ? ` ${tr(detail)}` : ` · ${tr(detail)}`) : ""}
        {incidentCode ? (" " + tr("(Mã hỗ trợ: {0})", incidentCode)) : ""}
      </span>
      {onRetry &&
        (status === "unsaved" || status === "offline" || status === "unconfirmed" || status === "error") && (
          <Button type="button" size="small" variant="outline" onClick={onRetry}>
            <RotateCcw size={14} />
            {tr(retryLabel)}
          </Button>
        )}
      {onReload && status === "conflict" && (
        <Button type="button" size="small" variant="outline" onClick={onReload}>
          <RefreshCw size={14} />
          {tr(reloadLabel)}
        </Button>
      )}
    </span>
  );
}
