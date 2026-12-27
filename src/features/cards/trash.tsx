"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { cueName } from "./cue";
import { manage, purgeCards } from "./manage";
import type { TrashRow } from "./tree";

type Props = { rows: TrashRow[]; revision: string; deck?: { id: string; name: string } };
type Action = { revision: string } & (
  | { kind: "recover" | "delete"; card: TrashRow }
  | { kind: "empty"; count: number; deck?: Props["deck"] }
);

export function TrashPage({ rows, revision }: Props) {
  return (
    <div className="mx-auto max-w-4xl">
      <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent" href="/on-the">
        <ArrowLeft size={16} /> Cây bộ thẻ
      </Link>
      <h1>Thùng rác</h1>
      <p className="my-3 leading-6 text-muted">
        {rows.length
          ? rows.length + " thẻ đang tạm ẩn khỏi hàng đợi. Bạn có thể khôi phục từng chiều về bộ cũ."
          : "Không có thẻ trong thùng rác."}
      </p>
      <TrashList rows={rows} revision={revision} />
    </div>
  );
}

export function TrashList({ rows, revision, deck }: Props) {
  const [choice, setChoice] = useState<Action>();
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const bulk = choice?.kind === "empty";
  const recovering = choice?.kind === "recover";
  const stale = choice && choice.revision !== revision;
  const valid = !bulk || confirmation.trim().normalize("NFC").toUpperCase() === "XÓA";
  function open(action: Action) {
    setChoice(action);
    setStatus("");
    setError("");
    setConfirmation("");
  }
  function close() {
    if (!lock.current) setChoice(undefined);
  }
  async function submit() {
    if (!choice || !valid || stale || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const common = { confirmed: true, revision: choice.revision };
      const result =
        choice.kind === "recover"
          ? await manage({ action: "recover", id: choice.card.id, revision: choice.revision })
          : await purgeCards(
              choice.kind === "empty"
                ? {
                    ...common,
                    confirmation: "XÓA",
                    count: choice.count,
                    ...(choice.deck ? { scope: "deck", deck: choice.deck.id } : { scope: "account" }),
                  }
                : { ...common, scope: "single", card: choice.card.id, count: 1 },
            );
      if (result.error) {
        setError(result.error);
        return;
      }
      setStatus(
        choice.kind === "recover"
          ? "Đã khôi phục thẻ về " + choice.card.path + ". Lịch ôn được giữ nguyên."
          : "Đã xóa vĩnh viễn " + (choice.kind === "empty" ? choice.count : 1) + " thẻ.",
      );
      setChoice(undefined);
    } catch {
      setError("Chưa xác nhận được thay đổi. Hãy tải lại trang để kiểm tra.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <p role="status" className="wrap-anywhere text-sm text-success">
        {status}
      </p>
      {!!rows.length && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <p className="text-sm text-muted">
            {deck ? "Chỉ áp dụng cho bộ đang mở, không gồm bộ con." : "Tất cả bộ cá nhân, kể cả bộ đã lưu trữ."}
          </p>
          <Button
            variant="outline"
            className="min-h-11 text-accent"
            onClick={() => open({ kind: "empty", revision, count: rows.length, deck })}
          >
            <Trash2 />
            Xóa tất cả ({rows.length})
          </Button>
        </div>
      )}
      <ul className="divide-y">
        {rows.map((card) => (
          <li key={card.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
            <div className="min-w-0 flex-1 basis-48 wrap-anywhere">
              {!deck && <p className="text-sm text-muted">{card.path}</p>}
              <p>
                <span lang="ja" className="text-lg font-semibold">
                  {card.surface}
                </span>{" "}
                · {cueName(card.kind, card.direction)}
              </p>
              {(card.archived || card.suspended) && (
                <p className="text-sm text-muted">{card.archived ? "Bộ đã lưu trữ" : "Thẻ đã tạm ngưng"}</p>
              )}
            </div>
            <div className="flex max-w-full flex-wrap items-center gap-1">
              <Button
                size="small"
                className="min-h-11 px-2 max-sm:[&_svg]:hidden"
                variant="outline"
                onClick={() => open({ kind: "recover", card, revision })}
              >
                <Undo2 />
                Khôi phục
              </Button>
              <Button
                size="small"
                className="min-h-11 px-2 text-accent max-sm:[&_svg]:hidden"
                variant="ghost"
                onClick={() => open({ kind: "delete", card, revision })}
              >
                <Trash2 />
                Xóa vĩnh viễn
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog
        open={!!choice}
        title={recovering ? "Khôi phục thẻ" : bulk ? "Xóa tất cả thẻ trong thùng rác?" : "Xóa vĩnh viễn thẻ này?"}
        onClose={close}
      >
        {choice && (
          <div className="account grid gap-4 wrap-anywhere">
            {choice.kind === "empty" ? (
              <>
                <p>
                  Bạn sắp xóa vĩnh viễn <b>{choice.count} thẻ</b> trong thùng rác{" "}
                  {choice.deck ? (
                    <>
                      của bộ <b>{choice.deck.name}</b>. Không gồm bộ con.
                    </>
                  ) : (
                    <b>trên toàn tài khoản, kể cả bộ đã lưu trữ.</b>
                  )}
                </p>
              </>
            ) : (
              <>
                <p>
                  <span lang="ja" className="font-semibold">
                    {choice.card.surface}
                  </span>{" "}
                  · {cueName(choice.card.kind, choice.card.direction)}
                </p>
                <p>
                  {recovering
                    ? "Đưa thẻ về " + choice.card.path + " với lịch ôn cũ."
                    : "Chỉ xóa chiều thẻ này trong " + choice.card.path + "."}
                </p>
                {recovering && (choice.card.archived || choice.card.suspended) && (
                  <p className="text-muted">Thẻ chỉ trở lại hàng đợi khi cả bộ và thẻ đều hoạt động.</p>
                )}
              </>
            )}
            {!recovering && (
              <p>
                Thẻ và lịch sử ôn tương ứng sẽ bị xóa. Nếu đây là chiều cuối cùng, ghi chú cũng bị xóa.{" "}
                <strong>Không thể hoàn tác.</strong>
              </p>
            )}
            {bulk && (
              <label>
                Nhập XÓA để xác nhận
                <input
                  autoComplete="off"
                  value={confirmation}
                  disabled={busy}
                  onChange={(e) => setConfirmation(e.target.value)}
                />
              </label>
            )}
            {(error || stale) && (
              <p role="alert" className="text-accent">
                {error || "Danh sách đã thay đổi. Hãy đóng và kiểm tra lại."}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={close}>
                Hủy
              </Button>
              <Button disabled={!valid || busy || !!stale} onClick={() => void submit()}>
                {recovering
                  ? "Xác nhận khôi phục"
                  : bulk
                    ? "Xóa vĩnh viễn " + choice.count + " thẻ"
                    : "Xác nhận xóa vĩnh viễn"}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
