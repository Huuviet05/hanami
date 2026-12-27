"use client";
import { useI18n } from "@/i18n/client";
import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight, Folder, FileAudio, Film, Captions, Link2Off } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Player } from "./player";
import { guestResult, tokenSchema, trail, type Listing } from "./catalog";
import type { Source } from "./model";
import { time } from "./captions";

type View = { source: Source; path: string } | Listing;
async function load(signal: AbortSignal, id?: string): Promise<View> {
  const token = tokenSchema.parse(location.hash.slice(1));
  const response = await fetch("/api/v1/shared", {
    signal,
    method: "POST",
    body: JSON.stringify({ token, id }),
    headers: { "content-type": "application/json" },
    cache: "no-store",
  });
  if (!response.ok) throw Error("link");
  const raw = await response.json();
  const data = guestResult.parse(raw);
  if ("source" in data)
    return {
      source: {
        ...data.source,
        position_ms: 0,
        bookmark: null,
        rights: "personal",
        state: "done",
        failure: null,
        updated_at: "",
        expires_at: null,
      },
      path: "/api/v1/shared/" + raw.tag + "/",
    };
  return data;
}

export function Visitor() {
  const tr = useI18n();
  const [id, setId] = useState<string>();
  const [folder, setFolder] = useState<string>();
  const [view, setView] = useState<View>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const reset = () => {
      setId(undefined);
      setFolder(undefined);
      setView(undefined);
      setRevision((n) => n + 1);
    };
    window.addEventListener("hashchange", reset);
    return () => window.removeEventListener("hashchange", reset);
  }, []);
  useEffect(() => {
    const task = new AbortController();
    let checking = false;
    async function refresh() {
      if (checking) return;
      checking = true;
      try {
        const next = await load(task.signal, id);
        if (!task.signal.aborted) {
          setFailed(false);
          setView(next);
        }
      } catch {
        if (!task.signal.aborted) {
          setFailed(true);
          setView(undefined);
        }
      } finally {
        checking = false;
      }
    }
    const focus = () => {
      if (!document.hidden) void refresh();
    };
    void refresh();
    document.addEventListener("visibilitychange", focus);
    return () => {
      task.abort();
      document.removeEventListener("visibilitychange", focus);
    };
  }, [id, revision]);
  function open(next?: string) {
    setView(undefined);
    setFailed(false);
    setId(next);
    window.scrollTo(0, 0);
  }
  const back = id && (
    <Button variant="ghost" className="mb-4" onClick={() => open()}>
      <ArrowLeft />
      {tr("Về thư mục")}
    </Button>
  );
  if (failed)
    return (
      <section className="mx-auto max-w-md py-10 text-center">
        {back}
        <Link2Off className="mx-auto mb-4 text-accent" size={36} />
        <h1>{tr("Chưa mở được học liệu")}</h1>
        <p role="alert" className="my-5 leading-7 text-muted">
          {tr("Kiểm tra kết nối và đường dẫn. Liên kết có thể đã hết hạn hoặc được chủ sở hữu thu hồi.")}
        </p>
        <Button
          variant="outline"
          onClick={() => {
            setFailed(false);
            setRevision((n) => n + 1);
          }}
        >
          {tr("Thử lại")}
        </Button>
      </section>
    );
  if (!view) return <p role="status">{tr("Đang mở học liệu…")}</p>;
  if ("source" in view)
    return (
      <>
        {back}
        <Player key={view.source.id + ":" + view.source.version} initial={view.source} guestPath={view.path} />
      </>
    );
  const here = view.folders.find((f) => f.id === folder) ?? view.folders.find((f) => f.id === view.root)!;
  const children = view.folders.filter((f) => f.parent_id === here.id);
  const files = view.files.filter((f) => f.folder_id === here.id);
  return (
    <div className="space-y-5">
      <nav className="shelf-path" aria-label={tr("Thư mục được chia sẻ")}>
        {trail(view.folders, here.id).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => setFolder(f.id)}
            aria-current={f.id === here.id ? "page" : undefined}
          >
            {f.title}
            <ChevronRight size={16} />
          </button>
        ))}
      </nav>
      <header>
        <h1 className="break-words">{here.title}</h1>
        <p className="mt-2 text-sm text-muted">
          {tr("Chỉ xem ·")} {children.length} {tr("thư mục ·")} {files.length} {tr("học liệu")}
        </p>
      </header>
      <div className="shelf-folders">
        {children.map((f) => (
          <button key={f.id} className="folder-tile" onClick={() => setFolder(f.id)}>
            <Folder size={25} />
            <span>{f.title}</span>
          </button>
        ))}
      </div>
      {!files.length && !children.length && <p className="py-6 text-muted">{tr("Chưa có học liệu được chia sẻ tại đây.")}</p>}
      <ul className="divide-y">
        {files.map((file) => {
          const Icon = file.kind === "mp3" ? FileAudio : file.kind === "mp4" ? Film : Captions;
          return (
            <li key={file.id}>
              <button
                className="flex min-h-16 w-full items-center gap-3 py-3 text-left hover:text-accent"
                onClick={() => open(file.id)}
              >
                <Icon className="shrink-0 text-accent" />
                <span className="min-w-0 flex-1 break-words font-semibold">
                  {file.title}
                  <span className="block text-sm font-normal text-muted">
                    {time(file.duration_ms).slice(0, 8)} · {file.count} {tr("câu")}
                  </span>
                </span>
                <ChevronRight size={18} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
