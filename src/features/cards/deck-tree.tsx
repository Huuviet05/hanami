"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  BookOpen,
  ChevronRight,
  Download,
  Ellipsis,
  FileUp,
  FolderOpen,
  FolderPlus,
  Layers,
  LockKeyhole,
  Pencil,
  Trash2,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useCourseProgress } from "../word-sets/use-course-progress";
import { useAccountCourse } from "../word-sets/use-account-course";
import { courseCounts } from "../word-sets/course-review";
import type { Unit } from "../word-sets/course";
import { branchIds, branchLink, curriculum, deckPath, personalTree, type Counts, type CourseBranch } from "./tree";
import type { Command, Deck, Overview } from "./model";
import { editDeck } from "./actions";

const labels = {
  create: "Tạo bộ",
  rename: "Đổi tên hoặc chuyển bộ",
  delete: "Chuyển thẻ và xóa bộ",
  archive: "Lưu trữ cả nhánh",
  restore: "Khôi phục",
};
type Mode = keyof typeof labels;
type Selection = { path: string; href: string; counts: Counts; deck?: Deck; nested: boolean; browse?: string };
const outline = buttonVariants({ variant: "outline", size: "small" });

function Numbers({ counts }: { counts?: Counts }) {
  return (
    <div className="deck-numbers">
      <span data-empty={!counts?.fresh}>
        {counts?.fresh ?? "–"} <small>mới</small>
      </span>
      <span data-empty={!counts?.learning}>
        {counts?.learning ?? "–"} <small>đang học</small>
      </span>
      <span data-empty={!counts?.due}>
        {counts?.due ?? "–"} <small>đến hạn</small>
      </span>
    </div>
  );
}

export function DeckTree({
  data,
  owner,
  storage,
  units,
}: {
  data: Overview | null;
  owner?: string;
  storage: string;
  units: Unit[];
}) {
  const router = useRouter();
  const local = useCourseProgress(storage, !owner);
  const cloud = useAccountCourse(storage, owner);
  const { progress, ready } = owner ? cloud : local;
  const count = courseCounts(progress, local.now);
  const decks = data?.decks ?? [];
  const inbox = decks.find((d) => d.is_inbox);
  const { roots, rows } = personalTree(decks);
  const nested = !!data && decks[0]?.parent_id !== undefined;
  const [selected, select] = useState<Selection>();
  const [menu, setMenu] = useState<Deck>();
  const [editing, edit] = useState<{ mode: Mode; deck?: Deck; revision: string }>();
  const [message, setMessage] = useState("");
  const [expanded, expand] = useState<string[]>([]);
  const key = "hanami:decks:open:" + (owner ?? "guest");
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const ids: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(ids)) expand(ids.filter((x) => typeof x === "string"));
      } catch {
        /* Storage is optional. */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [key]);
  useEffect(() => {
    if (!data) return;
    const next = Math.min(...data.decks.flatMap((d) => (!d.archived && d.upcoming ? [Date.parse(d.upcoming)] : [])));
    const refresh = () => router.refresh();
    const timer = window.setTimeout(refresh, Math.min(300000, Math.max(1500, next - Date.parse(data.as_of) + 200)));
    window.addEventListener("focus", refresh);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [data, router]);

  function toggle(id: string) {
    remember(expanded.includes(id) ? expanded.filter((k) => k !== id) : [...expanded, id]);
  }
  function remember(next: string[]) {
    expand(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* In-memory only. */
    }
  }
  function start(mode: Mode, deck?: Deck) {
    setMenu(undefined);
    setMessage("");
    if (data) edit({ mode, deck, revision: data.collection });
  }
  function row(id: string, depth: number, path = "", course?: CourseBranch): React.ReactNode {
    const deck = rows.get(id);
    const item = deck ?? course!;
    const full = path ? path + " / " + item.name : item.name;
    const children = item.children ?? [];
    const open = expanded.includes(id);
    const counts = deck ?? (course && ready ? count(course.level, course.from, course.to) : undefined);
    const href = deck ? "/on-the?deck=" + id : branchLink(course!);
    return (
      <li key={id}>
        <div className="deck-row">
          <div
            className="deck-title"
            style={
              { "--indent": depth * 1.45 + "rem", paddingInlineStart: "min(var(--indent),25%)" } as React.CSSProperties
            }
          >
            {children.length ? (
              <button
                className="deck-icon"
                aria-label={(open ? "Thu gọn " : "Mở ") + item.name}
                aria-expanded={open}
                onClick={() => toggle(id)}
              >
                <ChevronRight size={17} />
              </button>
            ) : (
              <span className="deck-dot" />
            )}
            <button
              disabled={!counts}
              className="deck-name"
              onClick={() =>
                counts &&
                select({
                  path: full,
                  href,
                  counts,
                  deck,
                  nested: !!children.length,
                  browse: course && href.replace("/on-the?", "/bo-tu-vung?"),
                })
              }
            >
              {item.name}
              {course?.hint && <small>{course.hint}</small>}
              {course?.part && (
                <small>
                  #{course.from}–{course.to}
                </small>
              )}
            </button>
          </div>
          <Numbers counts={counts} />
          {deck ? (
            <button className="deck-icon deck-more" aria-label={"Tùy chọn " + full} onClick={() => setMenu(deck)}>
              <Ellipsis size={19} />
            </button>
          ) : (
            <span className="deck-lock" title="Giáo trình chỉ dùng để học">
              <LockKeyhole size={15} aria-label="Chỉ đọc" />
            </span>
          )}
        </div>
        {!!children.length && open && (
          <ul>
            {children.map((c) => (typeof c === "string" ? row(c, depth + 1, full) : row(c.id, depth + 1, full, c)))}
          </ul>
        )}
      </li>
    );
  }
  const archived = decks.filter(
    (d) => d.archived && !d.archived_by && !decks.some((p) => p.id === d.parent_id && p.archived),
  );
  return (
    <div className="deck-browser">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Ôn thẻ</h1>
          <p className="mt-1 text-sm text-muted">Chọn tên bộ để ôn, bấm mũi tên để mở bộ con.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data ? (
            <>
              <Link prefetch={false} href="/bo-the?action=trash" className={outline}>
                <Trash2 /> Thùng rác
              </Link>
              <Link href="/bo-the?action=import" className={outline}>
                <FileUp /> Nhập tệp
              </Link>
              <Button size="small" onClick={() => start("create")}>
                <FolderPlus /> Tạo bộ
              </Button>
            </>
          ) : (
            !owner && (
              <Link className={outline} href="/dang-nhap">
                Đăng nhập để tạo bộ
              </Link>
            )
          )}
        </div>
      </header>
      {message && (
        <p className="mt-3 text-sm text-success" role="status">
          {message}
        </p>
      )}
      <div className="surface mt-6 overflow-hidden">
        <div className="deck-row deck-heading">
          <span>Bộ thẻ</span>
          <div className="deck-numbers">
            <span>Mới</span>
            <span>Đang học</span>
            <span>Đến hạn</span>
          </div>
        </div>
        {owner && (
          <section aria-label="Bộ của tôi">
            <div className="deck-group">
              <FolderOpen size={18} />
              <h2>Bộ của tôi</h2>
              {data && (
                <div className="deck-group-links">
                  {inbox && (
                    <Link href="/bo-the" prefetch={false}>
                      Chưa phân bộ{inbox.due > 0 && <span className="ml-1 text-success"> · {inbox.due} đến hạn</span>}
                    </Link>
                  )}
                  <Link href="/on-the?all=1" prefetch={false}>
                    Ôn tất cả
                  </Link>
                </div>
              )}
            </div>
            {!data ? (
              <p className="p-4" role="alert">
                Chưa tải được bộ cá nhân.{" "}
                <Link href="/bo-the" className="text-accent">
                  Mở quản lý thẻ
                </Link>
              </p>
            ) : roots.length ? (
              <ul>{roots.map((id) => row(id, 0))}</ul>
            ) : (
              <p className="px-5 py-4 text-sm leading-6 text-muted">
                Chưa có bộ riêng. Tạo bộ để sắp xếp thẻ hoặc mở Chưa phân bộ để xem các thẻ đã lưu nhanh.
              </p>
            )}
            {!!archived.length && (
              <details className="px-5 pb-2 text-sm">
                <summary className="cursor-pointer py-3">Đã lưu trữ ({archived.length})</summary>
                {archived.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-1">
                    {deckPath(decks, d.id)}
                    <Button size="small" variant="outline" onClick={() => start("restore", d)}>
                      Khôi phục
                    </Button>
                  </div>
                ))}
              </details>
            )}
          </section>
        )}
        <section aria-label="Giáo trình Hanami">
          <div className="deck-group">
            <BookOpen size={18} />
            <h2>Giáo trình Hanami</h2>
            <Link href="/bo-tu-vung">Tra từ vựng</Link>
          </div>
          {owner && !ready && (
            <p className="px-4 py-2 text-sm" role="status">
              {cloud.message}
              {cloud.status === "failed" && (
                <button className="ml-2 min-h-11 underline" onClick={() => window.location.reload()}>
                  Thử lại
                </button>
              )}
            </p>
          )}
          <ul>{curriculum(units).map((b) => row(b.id, 0, "", b))}</ul>
        </section>
      </div>
      <p className="mt-4 flex items-center gap-2 text-sm text-muted">
        <LockKeyhole size={15} className="shrink-0" />
        {owner
          ? "Giáo trình N5–N1 được khóa. Lịch ôn lưu theo tài khoản."
          : "Bạn có thể học ngay. Lịch ôn lưu trên trình duyệt này."}
      </p>
      <Dialog open={!!selected} title="Phạm vi ôn" onClose={() => select(undefined)}>
        {selected && (
          <div className="grid gap-4">
            <h3 className="wrap-anywhere">{selected.path}</h3>
            <div className="deck-preview">
              <Numbers counts={selected.counts} />
            </div>
            <p>
              Học ngay được{" "}
              <b>
                {selected.counts.due +
                  Math.min(selected.counts.fresh, selected.deck && data ? data.remaining : Infinity)}
              </b>{" "}
              thẻ{selected.nested ? ", tính cả các bộ con" : ""}.
              {selected.deck && data && (
                <span className="block text-sm text-muted">
                  Hôm nay còn tối đa {data.remaining} thẻ mới theo cài đặt cá nhân.
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className={buttonVariants()} prefetch={false} href={selected.href}>
                <Layers /> Bắt đầu ôn
              </Link>
              <Link href={selected.browse ?? "/bo-the?deck=" + selected.deck?.id} className={outline}>
                {selected.deck ? "Quản lý thẻ" : "Xem từ vựng"}
              </Link>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={!!menu} title="Tùy chọn bộ thẻ" onClose={() => setMenu(undefined)}>
        {menu && (
          <div className="deck-options">
            <p className="mb-2 wrap-anywhere text-sm text-muted">{deckPath(decks, menu.id)}</p>
            <Link href={"/bo-the?deck=" + menu.id}>
              <Layers />
              Quản lý thẻ
            </Link>
            {nested && (
              <button onClick={() => start("create", menu)}>
                <FolderPlus />
                Tạo bộ con
              </button>
            )}
            <Link href={"/bo-the?deck=" + menu.id + "&action=import"}>
              <FileUp />
              Nhập tệp
            </Link>
            <Link href={"/bo-the?deck=" + menu.id + "&action=export"}>
              <Download />
              Xuất TSV
            </Link>
            {!menu.is_default && (
              <>
                <button onClick={() => start("rename", menu)}>
                  <Pencil />
                  {nested ? labels.rename : "Đổi tên"}
                </button>
                <button onClick={() => start("archive", menu)}>
                  <Archive />
                  Lưu trữ
                </button>
                <button className="text-accent" onClick={() => start("delete", menu)}>
                  <Trash2 />
                  Xóa bộ
                </button>
              </>
            )}
          </div>
        )}
      </Dialog>
      {editing && (
        <DeckDialog
          {...editing}
          nested={nested}
          decks={decks}
          close={() => edit(undefined)}
          saved={(parent) => {
            const ids = new Set(expanded);
            const seen = new Set<string>();
            for (let id = parent; id && !seen.has(id); id = rows.get(id)?.parent_id ?? null) {
              seen.add(id);
              ids.add(id);
            }
            remember([...ids]);
            edit(undefined);
            setMessage("Đã cập nhật bộ thẻ. Lịch ôn vẫn được giữ nguyên.");
          }}
        />
      )}
    </div>
  );
}

function DeckDialog({
  mode,
  deck,
  decks,
  nested,
  revision,
  close,
  saved,
}: {
  mode: Mode;
  deck?: Deck;
  decks: Deck[];
  nested: boolean;
  revision: string;
  close: () => void;
  saved: (parent: string | null) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const exclude = mode !== "create" && deck ? branchIds(decks, deck.id) : new Set<string>();
  const options = decks
    .filter((d) => !d.archived && !exclude.has(d.id) && (mode === "delete" || !d.is_inbox))
    .map((d) => (
      <option key={d.id} value={d.id}>
        {deckPath(decks, d.id)}
      </option>
    ));
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (lock.current) return;
    const f = new FormData(e.currentTarget);
    const name = String(f.get("name") ?? "").trim();
    const position = nested ? { parent: String(f.get("parent") ?? "") || null } : {};
    const id = deck?.id ?? "";
    const command: Command =
      mode === "create"
        ? { action: mode, name, ...position, revision }
        : mode === "rename"
          ? { action: mode, id, name, ...position, revision }
          : mode === "delete"
            ? { action: mode, id, to: String(f.get("to")), revision }
            : { action: mode, id, revision };
    setBusy(true);
    lock.current = true;
    const result = await editDeck(command).catch(() => ({ error: "Không thể lưu. Hãy tải lại và thử lại." }));
    lock.current = false;
    setBusy(false);
    if (result.error) setError(result.error);
    else saved("parent" in command ? (command.parent ?? null) : null);
  }
  return (
    <Dialog open title={mode === "create" && deck ? "Tạo bộ con" : labels[mode]} onClose={() => !busy && close()}>
      <form className="account grid gap-4" onSubmit={submit}>
        {deck && <p className="wrap-anywhere text-sm text-muted">{deckPath(decks, deck.id)}</p>}
        {(mode === "create" || mode === "rename") && (
          <>
            <label>
              Tên bộ thẻ
              <input
                name="name"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.nativeEvent.isComposing) e.preventDefault();
                }}
                required
                maxLength={80}
                defaultValue={mode === "rename" ? deck?.name : ""}
              />
            </label>
            {nested && (
              <label>
                Bộ cha
                <select name="parent" defaultValue={(mode === "create" ? deck?.id : deck?.parent_id) ?? ""}>
                  <option value="">Bộ của tôi</option>
                  {options}
                </select>
              </label>
            )}
          </>
        )}
        {mode === "archive" && <p>Tạm ẩn cả nhánh khỏi hàng đợi. Bạn có thể khôi phục theo lịch cũ.</p>}
        {mode === "restore" && <p>Tiếp tục ôn nhánh này theo lịch đã lưu.</p>}
        {mode === "delete" && (
          <>
            <p>
              Các bộ con sẽ được đưa lên một cấp. Chỉ xóa vỏ bộ sau khi chuyển các ghi chú và thẻ trực tiếp, kể cả thẻ
              trong thùng rác. Lịch ôn được giữ nguyên.
            </p>
            <label>
              Chuyển thẻ sang
              <select required name="to" defaultValue={decks.find((d) => d.is_default)?.id}>
                {options}
              </select>
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-accent">
            {error}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {labels[mode]}
        </Button>
      </form>
    </Dialog>
  );
}
