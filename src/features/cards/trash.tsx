"use client";

import { useI18n } from "@/i18n/client";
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
  const tr = useI18n();
  return (
    <div className="mx-auto max-w-4xl">
      <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent" href="/on-the">
        <ArrowLeft size={16} /> {tr("Cây bộ thẻ")}
      </Link>
      <h1>{tr("Thùng rác")}</h1>
      <p className="my-3 leading-6 text-muted">
        {rows.length
          ? tr("{0} đang tạm ẩn khỏi hàng đợi. Bạn có thể khôi phục từng chiều về bộ cũ.", tr.cards(rows.length))
          : tr("Không có thẻ trong thùng rác.")}
      </p>
      <TrashList rows={rows} revision={revision} />
    </div>
  );
}

export function TrashList({ rows, revision, deck }: Props) {
  const tr = useI18n();
  const [choice, setChoice] = useState<Action>();
  const [confirmation, setConfirmation] = useState("");
  const [status, setStatus] = useState<{ path: string } | { deleted: number }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const bulk = choice?.kind === "empty";
  const recovering = choice?.kind === "recover";
  const stale = choice && choice.revision !== revision;
  const valid = !bulk || confirmation.trim().normalize("NFC").toUpperCase() === "XÓA";
  function open(action: Action) {
    setChoice(action);
    setStatus(undefined);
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
          ? { path: choice.card.path }
          : { deleted: choice.kind === "empty" ? choice.count : 1 },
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
        {status && ("path" in status
          ? tr("Đã khôi phục thẻ về {0}. Lịch ôn được giữ nguyên.", status.path)
          : tr("Đã xóa vĩnh viễn {0}.", tr.cards(status.deleted)))}
      </p>
      {!!rows.length && (
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
          <p className="text-sm text-muted">
            {deck ? tr("Chỉ áp dụng cho bộ đang mở, không gồm bộ con.") : tr("Tất cả bộ cá nhân, kể cả bộ đã lưu trữ.")}
          </p>
          <Button
            variant="outline"
            className="min-h-11 text-accent"
            onClick={() => open({ kind: "empty", revision, count: rows.length, deck })}
          >
            <Trash2 />
            {tr("Xóa tất cả ({0})", rows.length)}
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
                · {tr(cueName(card.kind, card.direction))}
              </p>
              {(card.archived || card.suspended) && (
                <p className="text-sm text-muted">{card.archived ? tr("Bộ đã lưu trữ") : tr("Thẻ đã tạm ngưng")}</p>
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
                {tr("Khôi phục")}
              </Button>
              <Button
                size="small"
                className="min-h-11 px-2 text-accent max-sm:[&_svg]:hidden"
                variant="ghost"
                onClick={() => open({ kind: "delete", card, revision })}
              >
                <Trash2 />
                {tr("Xóa vĩnh viễn")}
              </Button>
            </div>
          </li>
        ))}
      </ul>
      <Dialog
        open={!!choice}
        title={recovering ? tr("Khôi phục thẻ") : bulk ? tr("Xóa tất cả thẻ trong thùng rác?") : tr("Xóa vĩnh viễn thẻ này?")}
        onClose={close}
      >
        {choice && (
          <div className="account grid gap-4 wrap-anywhere">
            {choice.kind === "empty" ? (
              <p>
                <strong>{choice.deck
                  ? tr("Bạn sắp xóa vĩnh viễn {0} trong thùng rác của bộ {1}. Không gồm bộ con.", tr.cards(choice.count), choice.deck.name)
                  : tr("Bạn sắp xóa vĩnh viễn {0} trong thùng rác trên toàn tài khoản, kể cả bộ đã lưu trữ.", tr.cards(choice.count))}
                </strong>
              </p>
            ) : (
              <>
                <p>
                  <span lang="ja" className="font-semibold">
                    {choice.card.surface}
                  </span>{" "}
                  · {tr(cueName(choice.card.kind, choice.card.direction))}
                </p>
                <p>
                  {recovering
                    ? tr("Đưa thẻ về {0} với lịch ôn cũ.", choice.card.path)
                    : tr("Chỉ xóa chiều thẻ này trong {0}.", choice.card.path)}
                </p>
                {recovering && (choice.card.archived || choice.card.suspended) && (
                  <p className="text-muted">{tr("Thẻ chỉ trở lại hàng đợi khi cả bộ và thẻ đều hoạt động.")}</p>
                )}
              </>
            )}
            {!recovering && (
              <p>
                {tr("Thẻ và lịch sử ôn tương ứng sẽ bị xóa. Nếu đây là chiều cuối cùng, ghi chú cũng bị xóa.")}{" "}
                <strong>{tr("Không thể hoàn tác.")}</strong>
              </p>
            )}
            {bulk && (
              <label>
                {tr("Nhập XÓA để xác nhận")}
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
                {error ? tr(error) : tr("Danh sách đã thay đổi. Hãy đóng và kiểm tra lại.")}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={busy} onClick={close}>
                {tr("Hủy")}
              </Button>
              <Button disabled={!valid || busy || !!stale} onClick={() => void submit()}>
                {recovering
                  ? tr("Xác nhận khôi phục")
                  : bulk
                    ? tr("Xóa vĩnh viễn {0}", tr.cards(choice.count))
                    : tr("Xác nhận xóa vĩnh viễn")}
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
