"use client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Archive, ArchiveRestore, ArrowRight, FolderPlus, Layers, Pencil, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Editor } from "./editor";
import { editDeck } from "./actions";
import { NoteList } from "./note-list";
import { Planner } from "./planner";
import { Presets } from "./presets";
import { type Library, type Command } from "./model";

const labels = {
  create: "Tạo bộ",
  rename: "Đổi tên",
  delete: "Chuyển thẻ và xóa bộ",
  archive: "Lưu trữ",
  restore: "Khôi phục",
  limit: "Lưu giới hạn",
};
type Mode = keyof typeof labels;
export function Decks({ data }: { data: Library }) {
  const [chosen, setChosen] = useState("");
  const [mode, setMode] = useState<Mode>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const deck = data.decks.find((d) => d.id === chosen) ?? data.decks[0];
  const notes = data.notes.filter((n) => n.deck === deck.id);
  function show(next: Mode) {
    setMode(next);
    setError("");
    setMessage("");
  }
  async function submit(e: FormEvent<HTMLFormElement>, action: Mode) {
    e.preventDefault();
    if (lock.current) return;
    const form = new FormData(e.currentTarget);
    const id = deck.id;
    const name = String(form.get("name") ?? "").trim();
    const command: Command =
      action === "limit"
        ? { action, limit: Number(form.get("limit")) }
        : action === "create"
          ? { action, name }
          : action === "rename"
            ? { action, id, name }
            : action === "delete"
              ? { action, id, to: String(form.get("to")) }
              : { action, id };
    lock.current = true;
    setBusy(true);
    setMessage("");
    setError("");
    const res = await editDeck(command).catch(() => ({ error: "Chưa lưu được. Hãy thử lại." }));
    lock.current = false;
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (command.action === "delete") setChosen(command.to);
    if (command.action === "create" && "id" in res && typeof res.id === "string") setChosen(res.id);
    setMode(undefined);
    setMessage(action === "limit" ? "Đã lưu giới hạn thẻ mới." : "Đã cập nhật bộ thẻ.");
  }
  return (
    <>
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="kicker">Ghi nhớ mỗi ngày</p>
          <h1>Bộ thẻ của tôi</h1>
        </div>
        <Link href="/on-the" prefetch={false} className={buttonVariants({ variant: "ink" })}>
          Ôn thẻ <ArrowRight />
        </Link>
      </div>
      <div className="grid items-start gap-6 md:grid-cols-[14rem_1fr]">
        <aside className="grid min-w-0 gap-1">
          {data.decks.map((d) => (
            <button
              className={
                "press flex min-h-12 items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold hover:bg-soft " +
                (deck.id === d.id ? "bg-tint text-accent" : "")
              }
              key={d.id}
              aria-pressed={deck.id === d.id}
              onClick={() => {
                setChosen(d.id);
                setMessage("");
              }}
            >
              {d.archived ? <Archive aria-label="Đã lưu trữ" size={18} /> : <Layers size={18} />}
              {d.name}
              <span className="ml-auto text-xs">
                {data.notes.filter((n) => n.deck === d.id).reduce((count, n) => count + n.cards.length, 0)}
              </span>
            </button>
          ))}
          <Button variant="ghost" size="small" className="justify-start" onClick={() => show("create")}>
            <FolderPlus />
            Tạo bộ
          </Button>
          <Link href="/bo-tu-vung" className={buttonVariants({ variant: "soft", size: "small", className: "mt-2 justify-start" })}>
            Học từ vựng <ArrowRight size={15} />
          </Link>
        </aside>
        <section className="surface min-w-0 p-4 sm:p-6" key={deck.id}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2>{deck.name}</h2>
            {!deck.archived && <Editor decks={data.decks} deckId={deck.id} />}
          </div>
          {deck.archived && (
            <p className="mt-3 text-sm text-muted">Đã lưu trữ · Khôi phục để tiếp tục ôn theo lịch cũ.</p>
          )}
          {!deck.archived && <div className="flex flex-wrap items-center gap-2">
            <Presets data={data} deck={deck} />
            <Link prefetch={false} href={"/on-the?deck=" + deck.id} className={buttonVariants({ variant: "outline", size: "small" })}>
              Ôn bộ này <ArrowRight />
            </Link>
          </div>}
          {!deck.archived && data.as_of && <Planner data={data} deck={deck} />}
          {!deck.is_default && (
            <div className="mt-2 flex flex-wrap">
              <Button variant="ghost" size="small" onClick={() => show("rename")}>
                <Pencil />
                Đổi tên
              </Button>
              <Button
                variant="ghost"
                size="small"
                onClick={() => show(deck.archived ? "restore" : "archive")}
              >
                {deck.archived ? (
                  <>
                    <ArchiveRestore />
                    Khôi phục
                  </>
                ) : (
                  <>
                    <Archive />
                    Lưu trữ
                  </>
                )}
              </Button>
              <Button variant="ghost" size="small" onClick={() => show("delete")}>
                <Trash2 />
                Xóa bộ
              </Button>
            </div>
          )}
          <NoteList data={data} deck={deck} notes={notes} />
        </section>
        <form className="border-t pt-5 md:col-start-2" id="moi" onSubmit={(e) => submit(e, "limit")}>
          <h2>Nhịp học mỗi ngày</h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            Áp dụng cho tất cả bộ thẻ. Đặt 0 để chỉ ôn thẻ cũ. Giờ học theo{" "}
            {data.timezone.replaceAll("_", " ")}.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <label>
              Thẻ mới mỗi ngày (0–50)
              <input type="number" name="limit" min={0} max={50} required defaultValue={data.limit} />
            </label>
            <Button type="submit" variant="outline" disabled={busy}>
              Lưu giới hạn
            </Button>
          </div>
        </form>
      </div>
      {!mode && error && (
        <p role="alert" className="mt-3 text-accent">
          {error}
        </p>
      )}
      <p role="status" className="mt-3 text-right text-sm text-success">
        {message}
      </p>
      <Dialog
        open={!!mode}
        title={mode ? labels[mode] : "Bộ thẻ"}
        onClose={() => {
          if (!busy) {
            setMode(undefined);
            setError("");
          }
        }}
      >
        {mode && (
          <form className="account grid gap-4" onSubmit={(e) => submit(e, mode)}>
            {(mode === "create" || mode === "rename") && (
              <label>
                Tên bộ thẻ
                <input
                  name="name"
                  required
                  maxLength={80}
                  defaultValue={mode === "rename" ? deck.name : ""}
                />
              </label>
            )}
            {mode === "delete" && (
              <>
                <p>Xóa bộ “{deck.name}” sau khi chuyển toàn bộ ghi chú, thẻ và lịch ôn.</p>
                <label>
                  Chuyển sang
                  <select required name="to">
                    {data.decks
                      .filter((d) => d.id !== deck.id && !d.archived)
                      .map((d) => (
                        <option value={d.id} key={d.id}>
                          {d.name}
                        </option>
                      ))}
                  </select>
                </label>
              </>
            )}
            {mode === "archive" && (
              <p>Tạm ẩn thẻ trong “{deck.name}” khỏi hàng đợi. Hạn ôn và lịch sử vẫn được giữ.</p>
            )}
            {mode === "restore" && <p>Đưa “{deck.name}” trở lại hàng đợi theo lịch đã lưu.</p>}
            {error && (
              <p role="alert" className="text-accent">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy}>
              {labels[mode]}
            </Button>
          </form>
        )}
      </Dialog>
    </>
  );
}
