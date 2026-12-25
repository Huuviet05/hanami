"use client";
import { useActivity } from "./workspace";
import { SaveStatusBadge } from "@/features/sync/save-status";

export function ActivityTracker() {
  const failed = useActivity();
  if (!failed) return null;
  return (
    <div className="mb-3">
      <SaveStatusBadge status="offline" detail="Chưa ghi được thời gian học. Đang thử lại." />
    </div>
  );
}
