"use client";
import { useState } from "react";
import { Folder, Link2, Ellipsis, Share2, FolderInput, ShieldCheck, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  canShare,
  sharedParent,
  placement,
  linkFor,
  type Target,
  type Catalog,
  type Folder as FolderInfo,
} from "./catalog";
import type { Panel } from "./organizer";
import type { Summary } from "./model";

export const folderUrl = (id: string) => "/thu-vien?folder=" + id;
export const folderTarget = (f: FolderInfo): Target => ({ kind: "folder", title: f.title, id: f.id });
export const fileTarget = (s: Summary): Target => ({ kind: "file", title: s.title, id: s.id });
export function visibility(data: Catalog, s: Summary) {
  if (!canShare(data, s)) return "Chỉ mình tôi";
  return linkFor(data, s.id) ? "Có liên kết" : sharedParent(data, placement(data, s.id)) ? "Qua thư mục" : "Riêng tư";
}
export function Actions({
  target,
  open,
  remove,
  compact = false,
  ready = true,
}: {
  target: Target;
  open: (p: Panel) => void;
  remove?: () => void;
  compact?: boolean;
  ready?: boolean;
}) {
  const [show, setShow] = useState(false);
  const choose = (mode: Panel["mode"]) => {
    setShow(false);
    open({ target, mode });
  };
  return (
    <>
      {!compact && ready && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={"Chia sẻ " + target.title}
          title="Chia sẻ"
          onClick={() => choose("share")}
        >
          <Share2 />
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon"
        aria-label={"Quản lý " + target.title}
        title="Quản lý"
        onClick={() => setShow(true)}
      >
        <Ellipsis />
      </Button>
      <Dialog open={show} onClose={() => setShow(false)} title="Quản lý">
        <p className="mb-2 break-words font-medium">{target.title}</p>
        <div className="shelf-options">
          {ready && (
            <Button variant="ghost" onClick={() => choose("share")}>
              <Share2 />
              Chia sẻ
            </Button>
          )}
          {ready && target.kind === "file" && (
            <Button variant="ghost" onClick={() => choose("permission")}>
              <ShieldCheck />
              Quyền phân phối
            </Button>
          )}
          <Button variant="ghost" onClick={() => choose("rename")}>
            <Pencil />
            Đổi tên
          </Button>
          <Button variant="ghost" onClick={() => choose("move")}>
            <FolderInput />
            Di chuyển
          </Button>
          <Button
            variant="ghost"
            className="text-accent"
            onClick={() => {
              if (remove) {
                setShow(false);
                remove();
              } else choose("remove");
            }}
          >
            <Trash2 />
            {remove ? "Xóa học liệu" : "Xóa thư mục"}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
export function Folders({
  rows,
  data,
  open,
  drag,
}: {
  rows: FolderInfo[];
  data: Catalog;
  open: (p: Panel) => void;
  drag: (from: string, to: string) => void;
}) {
  return (
    <div className="shelf-folders">
      {rows.map((f) => {
        const shared = sharedParent(data, f.id);
        return (
          <div
            key={f.id}
            className="folder-tile"
            draggable
            onDragStart={(e) => e.dataTransfer.setData("application/x-hanami", f.id)}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/x-hanami")) e.preventDefault();
            }}
            onDrop={(e) => {
              if (e.dataTransfer.getData("application/x-hanami")) {
                e.preventDefault();
                drag(e.dataTransfer.getData("application/x-hanami"), f.id);
              }
            }}
          >
            <Link draggable={false} prefetch={false} href={folderUrl(f.id)}>
              <Folder className="shrink-0 text-accent" size={25} />
              <span className="min-w-0 break-words">
                {f.title}
                {shared && (
                  <small className="mt-1 flex items-center gap-1 text-xs font-normal text-muted">
                    <Link2 size={14} />
                    {shared.id === f.id ? "Có liên kết" : "Qua thư mục"}
                  </small>
                )}
              </span>
            </Link>
            <Actions target={folderTarget(f)} open={open} compact />
          </div>
        );
      })}
    </div>
  );
}
