"use client";

import { useI18n } from "@/i18n/client";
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
type Selection = { path: string; href: string; counts: Counts; deck?: Deck; nested: boolean; quiz?: string; browse?: string };
const outline = buttonVariants({ variant: "outline", size: "small" });

function Numbers({ counts }: { counts?: Counts }) {
  const tr = useI18n();
  return (
    <div className="deck-numbers">
      <span data-empty={!counts?.fresh}>
        {counts?.fresh ?? "–"} <small>{tr("mới")}</small>
      </span>
      <span data-empty={!counts?.learning}>
        {counts?.learning ?? "–"} <small>{tr("đang học")}</small>
      </span>
      <span data-empty={!counts?.due}>
        {counts?.due ?? "–"} <small>{tr("đến hạn")}</small>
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
  const tr = useI18n();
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
    const display = course ? tr.section(course.name) : item.name;
    const full = path ? path + " / " + display : display;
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
                aria-label={(open ? (tr("Thu gọn") + " ") : (tr("Mở") + " ")) + display}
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
                  quiz: deck?.id ?? (course?.unit && !course.part ? course.level + "-" + course.unit : undefined),
                  href,
                  counts,
                  deck,
                  nested: !!children.length,
                  browse: course && href.replace("/on-the?", "/bo-tu-vung?"),
                })
              }
            >
              {display}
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
            <button className="deck-icon deck-more" aria-label={(tr("Tùy chọn") + " ") + full} onClick={() => setMenu(deck)}>
              <Ellipsis size={19} />
            </button>
          ) : (
            <span className="deck-lock" title={tr("Giáo trình chỉ dùng để học")}>
              <LockKeyhole size={15} aria-label={tr("Chỉ đọc")} />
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
          <h1>{tr("Ôn thẻ")}</h1>
          <p className="mt-1 text-sm text-muted">{tr("Chọn tên bộ để ôn, bấm mũi tên để mở bộ con.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {data ? (
            <>
              <Link prefetch={false} href="/bo-the?action=trash" className={outline}>
                <Trash2 /> {tr("Thùng rác")}
              </Link>
              <Link href="/bo-the?action=import" className={outline}>
                <FileUp /> {tr("Nhập tệp")}
              </Link>
              <Button size="small" onClick={() => start("create")}>
                <FolderPlus /> {tr("Tạo bộ")}
              </Button>
            </>
          ) : (
            !owner && (
              <Link className={outline} href="/dang-nhap">
                {tr("Đăng nhập để tạo bộ")}
              </Link>
            )
          )}
        </div>
      </header>
      {message && (
        <p className="mt-3 text-sm text-success" role="status">
          {tr(message)}
        </p>
      )}
      <div className="surface mt-6 overflow-hidden">
        <div className="deck-row deck-heading">
          <span>{tr("Bộ thẻ")}</span>
          <div className="deck-numbers">
            <span>{tr("Mới")}</span>
            <span>{tr("Đang học")}</span>
            <span>{tr("Đến hạn")}</span>
          </div>
        </div>
        {owner && (
          <section aria-label={tr("Bộ của tôi")}>
            <div className="deck-group">
              <FolderOpen size={18} />
              <h2>{tr("Bộ của tôi")}</h2>
              {data && (
                <div className="deck-group-links">
                  {inbox && (
                    <Link href="/bo-the" prefetch={false}>
                      {tr("Chưa phân bộ")}{inbox.due > 0 && <span className="ml-1 text-success"> · {inbox.due} {tr("đến hạn")}</span>}
                    </Link>
                  )}
                  <Link href="/on-the?all=1" prefetch={false}>
                    {tr("Ôn tất cả")}
                  </Link>
                </div>
              )}
            </div>
            {!data ? (
              <p className="p-4" role="alert">
                {tr("Chưa tải được bộ cá nhân.")}{" "}
                <Link href="/bo-the" className="text-accent">
                  {tr("Mở quản lý thẻ")}
                </Link>
              </p>
            ) : roots.length ? (
              <ul>{roots.map((id) => row(id, 0))}</ul>
            ) : (
              <p className="px-5 py-4 text-sm leading-6 text-muted">
                {tr("Chưa có bộ riêng. Tạo bộ để sắp xếp thẻ hoặc mở Chưa phân bộ để xem các thẻ đã lưu nhanh.")}
              </p>
            )}
            {!!archived.length && (
              <details className="px-5 pb-2 text-sm">
                <summary className="cursor-pointer py-3">{tr("Đã lưu trữ (")}{archived.length})</summary>
                {archived.map((d) => (
                  <div key={d.id} className="flex flex-wrap items-center justify-between gap-1">
                    {deckPath(decks, d.id, tr("Chưa phân bộ"))}
                    <Button size="small" variant="outline" onClick={() => start("restore", d)}>
                      {tr("Khôi phục")}
                    </Button>
                  </div>
                ))}
              </details>
            )}
          </section>
        )}
        <section aria-label={tr("Giáo trình Hanami")}>
          <div className="deck-group">
            <BookOpen size={18} />
            <h2>{tr("Giáo trình Hanami")}</h2>
            <Link href="/bo-tu-vung">{tr("Tra từ vựng")}</Link>
          </div>
          {owner && !ready && (
            <p className="px-4 py-2 text-sm" role="status">
              {tr(cloud.message)}
              {cloud.status === "failed" && (
                <button className="ml-2 min-h-11 underline" onClick={() => window.location.reload()}>
                  {tr("Thử lại")}
                </button>
              )}
            </p>
          )}
          <ul>{curriculum(units).map((b) => row(b.id, 0, "", b))}</ul>
        </section>
      </div>
      {!owner && (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted">
          <LockKeyhole size={15} className="shrink-0" />
          {tr("Bạn có thể học ngay. Lịch ôn lưu trên trình duyệt này.")}
        </p>
      )}
      <Dialog open={!!selected} title={tr("Phạm vi ôn")} onClose={() => select(undefined)}>
        {selected && (
          <div className="grid gap-4">
            <h3 className="wrap-anywhere">{selected.path}</h3>
            <div className="deck-preview">
              <Numbers counts={selected.counts} />
            </div>
            <p>
              <b>{tr(selected.nested ? "Học ngay được {0}, tính cả các bộ con." : "Học ngay được {0}.",
                tr.cards(selected.counts.due +
                  Math.min(selected.counts.fresh, selected.deck && data ? data.remaining : Infinity)))}</b>
              {selected.deck && data && (
                <span className="block text-sm text-muted">
                  {tr("Hôm nay còn tối đa {0} mới theo cài đặt cá nhân.", tr.cards(data.remaining))}
                </span>
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <Link className={buttonVariants()} prefetch={false} href={selected.href}>
                <Layers /> {tr("Bắt đầu ôn")}
              </Link>
              {selected.quiz && <Link href={"/luyen-tap/bo-the?deck=" + selected.quiz} prefetch={false} className={outline}>
                {tr("Quiz từ bộ thẻ")}
              </Link>}
              <Link href={selected.browse ?? "/bo-the?deck=" + selected.deck?.id} className={outline}>
                {selected.deck ? tr("Quản lý thẻ") : tr("Xem từ vựng")}
              </Link>
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={!!menu} title={tr("Tùy chọn bộ thẻ")} onClose={() => setMenu(undefined)}>
        {menu && (
          <div className="deck-options">
            <p className="mb-2 wrap-anywhere text-sm text-muted">{deckPath(decks, menu.id, tr("Chưa phân bộ"))}</p>
            <Link href={"/bo-the?deck=" + menu.id}>
              <Layers />
              {tr("Quản lý thẻ")}
            </Link>
            {nested && (
              <button onClick={() => start("create", menu)}>
                <FolderPlus />
                {tr("Tạo bộ con")}
              </button>
            )}
            <Link href={"/bo-the?deck=" + menu.id + "&action=import"}>
              <FileUp />
              {tr("Nhập tệp")}
            </Link>
            <Link href={"/bo-the?deck=" + menu.id + "&action=export"}>
              <Download />
              {tr("Xuất TSV")}
            </Link>
            {!menu.is_default && (
              <>
                <button onClick={() => start("rename", menu)}>
                  <Pencil />
                  {nested ? tr(labels.rename) : tr("Đổi tên")}
                </button>
                <button onClick={() => start("archive", menu)}>
                  <Archive />
                  {tr("Lưu trữ")}
                </button>
                <button className="text-accent" onClick={() => start("delete", menu)}>
                  <Trash2 />
                  {tr("Xóa bộ")}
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
  const tr = useI18n();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const exclude = mode !== "create" && deck ? branchIds(decks, deck.id) : new Set<string>();
  const options = decks
    .filter((d) => !d.archived && !exclude.has(d.id) && (mode === "delete" || !d.is_inbox))
    .map((d) => (
      <option key={d.id} value={d.id}>
        {deckPath(decks, d.id, tr("Chưa phân bộ"))}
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
    <Dialog open title={mode === "create" && deck ? tr("Tạo bộ con") : tr(labels[mode])} onClose={() => !busy && close()}>
      <form className="account grid gap-4" onSubmit={submit}>
        {deck && <p className="wrap-anywhere text-sm text-muted">{deckPath(decks, deck.id, tr("Chưa phân bộ"))}</p>}
        {(mode === "create" || mode === "rename") && (
          <>
            <label>
              {tr("Tên bộ thẻ")}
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
                {tr("Bộ cha")}
                <select name="parent" defaultValue={(mode === "create" ? deck?.id : deck?.parent_id) ?? ""}>
                  <option value="">{tr("Bộ của tôi")}</option>
                  {options}
                </select>
              </label>
            )}
          </>
        )}
        {mode === "archive" && <p>{tr("Tạm ẩn cả nhánh khỏi hàng đợi. Bạn có thể khôi phục theo lịch cũ.")}</p>}
        {mode === "restore" && <p>{tr("Tiếp tục ôn nhánh này theo lịch đã lưu.")}</p>}
        {mode === "delete" && (
          <>
            <p>
              {tr("Các bộ con sẽ được đưa lên một cấp. Chỉ xóa vỏ bộ sau khi chuyển các ghi chú và thẻ trực tiếp, kể cả thẻ trong thùng rác. Lịch ôn được giữ nguyên.")}
            </p>
            <label>
              {tr("Chuyển thẻ sang")}
              <select required name="to" defaultValue={decks.find((d) => d.is_default)?.id}>
                {options}
              </select>
            </label>
          </>
        )}
        {error && (
          <p role="alert" className="text-accent">
            {tr(error)}
          </p>
        )}
        <Button type="submit" disabled={busy}>
          {tr(labels[mode])}
        </Button>
      </form>
    </Dialog>
  );
}
