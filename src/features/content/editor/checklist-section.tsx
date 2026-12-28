"use client";
import { useI18n } from "@/i18n/client";
import { diagnostic } from "@/features/content/diagnostics";
import { AlertTriangle, CheckCircle2, ChevronRight, XCircle } from "lucide-react";
import type { ChecklistItem, EditorSectionId } from "../cms-types";

export function ChecklistSection({
  items,
  serverIssues,
  onJump,
}: {
  items: ChecklistItem[];
  serverIssues: string[];
  onJump: (section: EditorSectionId, anchor?: string) => void;
}) {
  const tr = useI18n();
  const errorCount = items.filter((i) => i.status === "error").length;
  const warnCount = items.filter((i) => i.status === "warn").length;

  return (
    <section className="surface grid gap-4 p-5 sm:p-6" aria-label={tr("Kiểm tra trước xuất bản")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>{tr("Kiểm tra trước xuất bản")}</h2>
        <span
          className="status-badge"
          data-tone={errorCount > 0 ? "wrong" : warnCount > 0 ? "consolidating" : "correct"}
        >
          {errorCount > 0
            ? tr("{0} mục lỗi", errorCount)
            : warnCount > 0
              ? tr("{0} mục cần xác nhận", warnCount)
              : tr("Đủ điều kiện gửi duyệt")}
        </span>
      </div>
      <p className="text-sm text-muted">
        {tr("Nhấn vào từng mục để chuyển thẳng đến trường cần sửa. Quyền xuất bản luôn được máy chủ kiểm tra lại.")}
      </p>
      <div className="grid gap-2">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className="cms-checklist-row"
            data-status={item.status}
            onClick={() => onJump(item.section, item.anchor)}
          >
            {item.status === "ok" ? (
              <CheckCircle2 size={18} className="shrink-0 text-success" />
            ) : item.status === "error" ? (
              <XCircle size={18} className="shrink-0 text-accent" />
            ) : (
              <AlertTriangle size={18} className="shrink-0 text-[#92400e] dark:text-[#fcd34d]" />
            )}
            <span className="min-w-0 flex-1 text-left">
              <strong className="block text-sm">{tr(item.label_vi)}</strong>
              <span className="block text-xs text-muted">{diagnostic(tr, item.detail_vi)}</span>
            </span>
            <ChevronRight size={16} className="shrink-0 text-muted" />
          </button>
        ))}
      </div>

      {serverIssues.length > 0 && (
        <div className="danger-zone grid gap-2 p-4 text-sm">
          <strong className="text-accent">{tr("Điều kiện chặn do máy chủ trả về (")}{serverIssues.length})</strong>
          <ul className="grid list-disc gap-1 pl-5 text-xs">
            {serverIssues.map((issue) => (
              <li key={diagnostic(tr, issue)}>{diagnostic(tr, issue)}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
