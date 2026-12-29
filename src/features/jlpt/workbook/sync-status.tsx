import { CloudCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import type { useDraft } from "./use-draft";

type SyncInfo = ReturnType<typeof useDraft>;

export function SyncStatus({ info, reload, started }: {
  info: SyncInfo; reload?: () => void; started: boolean;
}) {
  const tr = useI18n();
  if (info.state === "failed") return (
    <div role="alert" className="mt-2 text-sm">
      {tr("Chưa lưu được. Giữ trang này mở và thử lại.")}{" "}
      <Button variant="outline" onClick={() => void info.persist(info.draft)}>{tr("Lưu lại")}</Button>
    </div>
  );
  if (info.state === "conflict") return (
    <div role="alert" className="mt-2 text-sm">
      {tr("Bài trên thiết bị khác mới hơn. Tải bản mới để tiếp tục. Thay đổi chưa lưu ở đây sẽ bị bỏ.")}{" "}
      <Button variant="outline" onClick={reload}>{tr("Tải bản mới")}</Button>
    </div>
  );
  const label = info.state === "saving" ? tr("Đang lưu…")
    : info.refreshing ? tr("Đang kiểm tra bài dở…")
    : info.state === "offline" ? tr("Chưa kiểm tra được bài trên thiết bị khác.")
    : info.state === "updated" ? tr("Đã cập nhật từ thiết bị khác")
    : info.state === "saved" || started ? tr("Đã lưu vào tài khoản") : tr("Tự lưu theo tài khoản");
  return (
    <div className="mt-1 flex min-h-11 items-center justify-between gap-2 text-sm text-muted">
      <span role="status" className="flex items-center gap-2">
        {(info.state === "saved" || info.state === "updated") && <CloudCheck size={16} className="shrink-0" aria-hidden/>}
        {label}
      </span>
      {info.canRefresh && (
        <Button size="icon" variant="ghost" disabled={info.refreshing}
          title={tr("Kiểm tra bài trên thiết bị khác")} aria-label={tr("Kiểm tra bài trên thiết bị khác")}
          onClick={() => void info.refresh()}>
          <RefreshCw aria-hidden className={info.refreshing ? "motion-safe:animate-spin" : ""}/>
        </Button>
      )}
    </div>
  );
}
