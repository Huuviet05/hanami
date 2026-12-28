"use client";
import { useI18n } from "@/i18n/client";
import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { deckPath } from "./tree";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Editor } from "./editor";
import { editDeck } from "./actions";
import { NoteList } from "./note-list";
import { Planner } from "./planner";
import { Presets } from "./presets";
import { type Library } from "./model";

export function Decks({ data, id, initial }: { data: Library; id?: string; initial?: "import" | "export" }) {
  const tr = useI18n();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const deck = id ? data.decks.find((d) => d.id === id && !d.archived) : data.decks.find((d) => d.is_default);
  if (!deck)
    return (
      <p>
        {tr("Bộ thẻ không còn hoạt động.")}{" "}
        <Link className="text-accent" href="/on-the">
          {tr("Về cây bộ thẻ")}
        </Link>
      </p>
    );
  const notes = data.notes.filter((n) => n.deck === deck.id);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    const limit = Number(new FormData(e.currentTarget).get("limit"));
    const res = await editDeck({ action: "limit", limit }).catch(() => ({ error: "Chưa lưu được giới hạn." }));
    setMessage(res.error ?? "Đã lưu giới hạn thẻ mới.");
    lock.current = false;
    setBusy(false);
  }
  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link className="inline-flex min-h-11 items-center gap-2 font-semibold text-accent" href="/on-the">
            <ArrowLeft size={16} /> {tr("Cây bộ thẻ")}
          </Link>
          <h1>{tr("Quản lý thẻ")}</h1>
        </div>
        <label className="w-full sm:max-w-md">
          {tr("Bộ đang mở")}
          <select value={deck.id} onChange={(e) => router.push("/bo-the?deck=" + e.target.value)}>
            {data.decks
              .filter((d) => !d.archived)
              .map((d) => (
                <option value={d.id} key={d.id}>
                  {deckPath(data.decks, d.id, tr("Chưa phân bộ"))}
                </option>
              ))}
          </select>
        </label>
      </div>
      <section className="surface min-w-0 p-4 sm:p-6" key={deck.id}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="wrap-anywhere">{deckPath(data.decks, deck.id, tr("Chưa phân bộ"))}</h2>
          <Editor decks={data.decks} deckId={deck.id} />
        </div>
        <p className="mb-3 text-sm text-muted">
          {tr("Danh sách chỉ hiện ghi chú trực tiếp. Khi ôn, các bộ con cũng được tính.")}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Presets data={data} deck={deck} />
          <Link prefetch={false} href={"/luyen-tap/bo-the?deck=" + deck.id} className={buttonVariants({ variant: "soft", size: "small" })}>
            {tr("Quiz từ bộ thẻ")}
          </Link>
          <Link
            prefetch={false}
            href={"/on-the?deck=" + deck.id}
            className={buttonVariants({ variant: "outline", size: "small" })}
          >
            {tr("Ôn bộ này")} <ArrowRight />
          </Link>
        </div>
        {data.as_of && <Planner data={data} deck={deck} />}
        <NoteList data={data} deck={deck} notes={notes} initial={initial} root={!id && initial === "import"} />
      </section>
      <form className="mt-5 flex flex-wrap items-end gap-3" id="moi" onSubmit={submit}>
        <label>
          {tr("Thẻ mới mỗi ngày (0–50)")}
          <input type="number" name="limit" min={0} max={50} required defaultValue={data.limit} />
        </label>
        <Button type="submit" variant="outline" disabled={busy}>
          {tr("Lưu giới hạn")}
        </Button>
        <p className="text-sm" role="status">
          {tr(message)}
        </p>
      </form>
    </div>
  );
}
