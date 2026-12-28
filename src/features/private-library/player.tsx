"use client";

import { serviceErrorKey, UserFacingError } from "../../i18n/service-errors";
import { useI18n } from "@/i18n/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, BookmarkPlus, ChevronRight, Download, Languages, Pencil, Play, Repeat2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SelectMenu } from "@/components/ui/select";
import { useActivity } from "../study/workspace";
import { normalize } from "../study/text";
import { send } from "./client";
import { exportTrack, time, type Cue } from "./captions";
import { Edit } from "./edit";
import { Generate } from "./generate";
import { ParallelPanel } from "./parallel-panel";
import { useParallel } from "./use-parallel";
import { linkedVideo } from "./transcript";
import { currentLine, videoWindows } from "./playback";
import { Japanese, useReadings } from "./reading";
import { VideoPlayer, type Playback } from "./youtube-player";
import type { Source } from "./model";

function Activity() {
  useActivity();
  return null;
}
export function Player({ initial, seek, guestPath }: { initial: Source; seek?: number; guestPath?: string }) {
  const tr = useI18n();
  const guest = !!guestPath;
  const [source, setSource] = useState(initial);
  const [position, setPosition] = useState(seek ?? initial.position_ms);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [showVi, setShowVi] = useState(true);
  const [repeat, setRepeat] = useState(false);
  const [edit, setEdit] = useState(false);
  const [error, setError] = useState(false);
  const [rate, setRate] = useState(1);
  const media = useRef<Playback | null>(null);
  const [furigana, setFurigana] = useState(true);
  const { readings, pending, failed } = useReadings(source.cues, furigana);
  const previewEnd = useRef<number | null>(null);
  const selected = useRef(false);
  const persisted = useRef(initial.position_ms);
  const savedAt = useRef(0);
  const confirming = useRef(false);
  const [savingMoment, setSavingMoment] = useState(false);
  const job = useRef<string | null>(null);
  const { id, version, cues, kind, title, origin } = source;
  const results = cues.filter((c) => normalize(c.ja + " " + c.vi).includes(normalize(query)));
  const videoId = linkedVideo(source);
  const last = useRef(videoId ? initial.position_ms : position);
  const study = useParallel(videoId, source.duration_ms, position, setPosition);
  const windows = useMemo(
    () => (videoId ? videoWindows(cues, source.duration_ms) : cues),
    [cues, source.duration_ms, videoId],
  );
  const active = videoId
    ? currentLine(windows, position)
    : cues.findLast((c) => position >= c.start && position < c.end);
  const seekTo = useCallback((at: number) => {
    if (media.current) media.current.currentTime = at / 1000;
  }, []);
  const text = kind === "text" && !videoId;
  const key = { id, version };
  const [savingCard, setSavingCard] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>('[aria-current="step"]');
    if (row && !query && list.current && !list.current.contains(document.activeElement))
      list.current.scrollTop = row.offsetTop - (list.current.clientHeight - row.clientHeight) / 2;
  }, [active?.id, query]);

  useEffect(() => {
    if (guest) return;
    function leave() {
      if (!confirming.current && last.current !== persisted.current)
        void send({ action: "position", id, version, position: last.current }, undefined, true).catch(() => {});
    }
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [id, version, guest]);

  async function savePosition(at: number, bookmark?: string | null) {
    if (guest) return false;
    const seq = ++savedAt.current;
    try {
      await send({ action: "position", ...key, position: at, bookmark }, undefined, confirming.current);
      if (bookmark !== undefined) setSource((s) => ({ ...s, bookmark }));
      if (seq === savedAt.current) {
        persisted.current = at;
        setStatus(
          bookmark === null
            ? "Đã bỏ đánh dấu."
            : bookmark
              ? "Đã đánh dấu câu."
              : (tr("Đã lưu vị trí") + " ") + time(at).slice(0, 8),
        );
      }
      return seq === savedAt.current;
    } catch (e) {
      if (seq === savedAt.current) setStatus(serviceErrorKey(e));
      return false;
    }
  }
  function jump(row: Cue, preview = false) {
    const el = media.current;
    const index = cues.findIndex((c) => c.id === row.id);
    const c =
      index >= 0 && (!preview || (cues[index].start === row.start && cues[index].end === row.end && !row.manualTiming))
        ? windows[index]
        : row;
    if (study.enabled && !preview) {
      study.seek(c.start);
      return;
    }
    if (preview) previewEnd.current = c.end;
    else {
      previewEnd.current = null;
      selected.current = !!videoId;
      setPosition(c.start);
      if (!videoId) {
        last.current = c.start;
        void savePosition(c.start);
      }
    }
    if (el) {
      seekTo(c.start);
      void el.play().catch(() => setError(true));
    }
  }
  function tick(landed = false) {
    if (study.enabled) return;
    const el = media.current;
    if (!el) return;
    const at = Math.min(source.duration_ms, Math.round(el.currentTime * 1000));
    if (el.seeking) return;
    if (previewEnd.current !== null) {
      if (at >= previewEnd.current) el.pause();
      return;
    }
    if (repeat && active && !el.paused && at >= active.end && last.current < active.end) {
      seekTo(active.start);
      return;
    }
    if (
      (landed && selected.current) ||
      Math.abs(at - last.current) > 5000 ||
      Math.floor(at / 10000) !== Math.floor(last.current / 10000)
    )
      void savePosition(at);
    if (landed) selected.current = false;
    last.current = at;
    setPosition(at);
  }
  useEffect(() => {
    if (!repeat && !edit) return;
    const handle = window.setInterval(() => {
      const el = media.current;
      if (!el || el.paused || el.seeking) return;
      const until = previewEnd.current;
      if (until !== null && el.currentTime * 1000 >= until) el.pause();
      if (until === null && repeat && active && el.currentTime * 1000 >= active.end) seekTo(active.start);
    }, 25);
    return () => window.clearInterval(handle);
  }, [active, repeat, edit, seekTo]);
  function endEdit() {
    media.current?.pause();
    previewEnd.current = null;
    seekTo(last.current);
    setPosition(last.current);
    setEdit(false);
  }
  async function download(srt: boolean) {
    try {
      job.current ??= crypto.randomUUID();
      const data = await send({ action: "export", job: job.current, ...key });
      if (!data.cues) throw new UserFacingError("Chưa xuất được phụ đề.");
      const url = URL.createObjectURL(new Blob([exportTrack(data.cues, srt)], { type: "text/plain;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = title + (srt ? ".srt" : ".vtt");
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus((tr("Đã xuất phụ đề ·") + " ") + job.current.slice(0, 8));
    } catch (e) {
      job.current = null;
      setStatus(serviceErrorKey(e));
    }
  }
  const controls = {
    src: (guestPath ?? "/api/v1/library/") + id + "?v=" + version,
    "aria-label": title,
    controls: true,
    preload: "metadata",
    ref: (element: HTMLMediaElement | null) => {
      media.current = element;
    },
    onLoadedMetadata: () => {
      if (media.current) {
        media.current.currentTime = last.current / 1000;
        media.current.playbackRate = rate;
      }
    },
    onTimeUpdate: () => tick(),
    onError: () => setError(true),
    onCanPlay: () => setError(false),
    onPause: () => {
      if (previewEnd.current === null) void savePosition(last.current);
    },
  };
  function startParallel() {
    if (study.enabled) return;
    media.current?.pause();
    selected.current = false;
    previewEnd.current = null;
    setRepeat(false);
    setError(false);
    setStatus("");
    study.join();
  }
  async function confirmPosition() {
    if (confirming.current) return;
    confirming.current = true;
    setSavingMoment(true);
    setStatus("Đang lưu mốc học…");
    try {
      if (await savePosition(position)) last.current = position;
    } finally {
      confirming.current = false;
      setSavingMoment(false);
    }
  }
  const caption = (
    <div className="mt-4 min-h-44 border-y py-5">
      <p className="text-sm font-medium tabular-nums text-accent">
        {time(position)} / {time(source.duration_ms)}
      </p>
      {active ? (
        <>
          <p lang="ja" className="my-4 break-words text-2xl leading-loose font-medium">
            <Japanese cue={active} parts={readings?.get(active.id)} />
          </p>
          {showVi && active.vi && <p className="break-words leading-7 text-muted">{active.vi}</p>}
        </>
      ) : (
        <p className="my-6 text-muted">
          {!cues.length
            ? guest
              ? tr("Nguồn này chưa có phụ đề.")
              : tr("Tạo phụ đề tự động hoặc chọn Chỉnh phụ đề để thêm lời.")
            : position === 0 || !videoId
              ? tr("Chọn một câu trong phụ đề.")
              : position >= cues[cues.length - 1].end
                ? tr("Đã hết lời thoại.")
                : tr("Đang chờ câu tiếp theo…")}
        </p>
      )}
    </div>
  );
  const marked = cues.find((c) => c.id === source.bookmark);
  return (
    <div className="space-y-5">
      {!guest && <Activity />}
      <header>
        <h1 className="break-words">{title}</h1>
        <p className="mt-2 break-words text-sm text-muted">
          {videoId ? "YouTube" : origin} · {guest ? tr("Chỉ xem") : tr("Thư viện cá nhân")}
        </p>
      </header>
      <div className="private-workspace">
        <section className="min-w-0">
          {videoId && (
            <div role="group" aria-label={tr("Chế độ xem")} className="source-switch mb-2">
              <button
                type="button"
                disabled={savingMoment}
                aria-pressed={!study.enabled}
                onClick={() => {
                  if (study.enabled) {
                    study.exit();
                    setStatus("");
                    setPosition(last.current);
                  }
                }}
              >
                Trong Hanami
              </button>
              <button type="button" aria-pressed={study.enabled} onClick={startParallel}>
                {tr("Học song song")}
              </button>
            </div>
          )}
          {videoId && study.enabled ? (
            <ParallelPanel
              caption={caption}
              videoId={videoId}
              position={position}
              duration={source.duration_ms}
              study={study}
              cues={windows}
              active={active}
              showVi={showVi}
              reading={active ? readings?.get(active.id) : undefined}
              save={guest ? undefined : () => void confirmPosition()}
              saving={savingMoment}
              status={status}
            />
          ) : videoId ? (
            <VideoPlayer
              onParallel={startParallel}
              confirmed={() => last.current}
              onRestore={() => {
                setRepeat(false);
                previewEnd.current = null;
                selected.current = false;
                setPosition(last.current);
                seekTo(last.current);
                void media.current?.play().catch(() => setError(true));
              }}
              id={videoId}
              api={media}
              onTick={tick}
              onPause={controls.onPause}
              start={position}
              rate={rate}
            />
          ) : kind === "mp4" ? (
            <video {...controls} playsInline className="aspect-video w-full rounded-xl bg-black" />
          ) : kind === "mp3" ? (
            <audio {...controls} className="w-full" />
          ) : null}
          {error && (
            <p role="alert" className="mt-2 text-accent">
              {tr("Chưa phát được tệp. Kiểm tra kết nối hoặc tải lại phiên bản mới nhất.")}
            </p>
          )}
          {!study.enabled && caption}
          {!!cues.length && (
            <div className="reading-bar">
              <Button variant="ghost" aria-pressed={furigana} onClick={() => setFurigana(!furigana)}>
                <span lang="ja">あ</span> Furigana
              </Button>
              <Button variant="ghost" aria-pressed={showVi} onClick={() => setShowVi(!showVi)}>
                <Languages /> {tr("Dịch Việt")}
              </Button>
            </div>
          )}
          {pending && (
            <p className="text-sm text-muted" role="status">
              {tr("Đang tra cách đọc…")}
            </p>
          )}
          {failed && (
            <p className="text-sm text-muted" role="alert">
              {tr("Chưa tải được từ điển. Tải lại trang để thử lại.")}
            </p>
          )}
          {active && (active.autoVi || active.autoJa) && (
            <p className="text-sm text-muted">
              {active.autoJa ? tr("Lời tự động") : ""}
              {active.autoJa && active.autoVi ? " · " : ""}
              {active.autoVi ? tr("Dịch máy") : ""}
              {active.estimated && (" " + tr("· Mốc ước tính"))}
            </p>
          )}
          <div className="library-controls my-3">
            {!text && !study.enabled && (
              <>
                <Button
                  disabled={!active}
                  variant={repeat ? "soft" : "outline"}
                  aria-pressed={repeat}
                  onClick={() => {
                    setRepeat(!repeat);
                    if (!repeat && active) jump(active);
                  }}
                >
                  <Repeat2 />
                  {tr("Lặp câu")}
                </Button>
                <SelectMenu
                  ariaLabel={tr("Tốc độ")}
                  className="min-w-[5.25rem]"
                  value={String(rate)}
                  options={[0.5, 0.75, 0.9, 1, 1.25, 1.5].map((n) => ({
                    value: String(n),
                    label: `${n}×`,
                  }))}
                  onValueChange={(next) => {
                    const value = Number(next);
                    setRate(value);
                    if (media.current) media.current.playbackRate = value;
                  }}
                />
              </>
            )}
            {!guest && (
              <>
                <Button
                  variant="outline"
                  disabled={!active || savingMoment}
                  aria-pressed={!!active && active.id === source.bookmark}
                  onClick={() =>
                    active &&
                    void savePosition(
                      videoId ? last.current : position,
                      active.id === source.bookmark ? null : active.id,
                    )
                  }
                >
                  <Bookmark /> {active && active.id === source.bookmark ? tr("Bỏ đánh dấu") : tr("Đánh dấu")}
                </Button>
                <Button
                  disabled={savingCard || !active?.vi.trim() || active.ja.length > 300 || active.vi.length > 500}
                  onClick={async () => {
                    if (!active || savingCard) return;
                    setSavingCard(true);
                    try {
                      await send({ action: "card", line: active.id, ...key });
                      setStatus("Câu đã có trong bộ thẻ mặc định.");
                    } catch (e) {
                      setStatus(serviceErrorKey(e));
                    } finally {
                      setSavingCard(false);
                    }
                  }}
                >
                  <BookmarkPlus />
                  {savingCard ? tr("Đang lưu…") : tr("Lưu thẻ")}
                </Button>
              </>
            )}
          </div>
          {!guest && active && !active.vi && <p className="text-sm text-muted">{tr("Thêm bản dịch để lưu câu thành thẻ.")}</p>}
          {marked && (
            <Button variant="ghost" onClick={() => jump(marked)}>
              {tr("Về dấu trang ·")} {time(marked.start)}
            </Button>
          )}
          {!study.enabled && (
            <p role="status" className="my-2 min-h-6 text-sm text-muted">
              {tr(status)}
            </p>
          )}
        </section>
        <section className="min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2>{tr("Phụ đề ·")} {cues.length}</h2>
            {!guest && !study.enabled && (
              <>
                <Generate
                  source={source}
                  pause={() => media.current?.pause()}
                  accept={(rows) => {
                    job.current = null;
                    setSource({ ...source, cues: rows, version: version + 1 });
                    setStatus("Đã lưu phụ đề.");
                  }}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    media.current?.pause();
                    setEdit(true);
                  }}
                >
                  <Pencil />
                  {tr("Chỉnh phụ đề")}
                </Button>
              </>
            )}
          </div>
          {!!cues.length && (
            <>
              <label className="library-search my-3 flex items-center gap-2 rounded-xl border bg-panel px-3">
                <Search size={18} />
                <input
                  type="search"
                  aria-label={tr("Tìm câu")}
                  className="min-h-11 min-w-0 flex-1 bg-transparent"
                  value={query}
                  placeholder={tr("Tìm câu Nhật hoặc Việt")}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              {!results.length && <p className="p-4">{tr("Không tìm thấy câu.")}</p>}
              <ol ref={list} className="private-lines">
                {results.map((c) => (
                  <li key={c.id}>
                    <button onClick={() => jump(c)} aria-current={c.id === active?.id ? "step" : undefined}>
                      <span className="mb-1 flex items-center gap-2 text-sm font-semibold tabular-nums text-accent">
                        {c.id === source.bookmark ? (
                          <Bookmark size={16} />
                        ) : study.enabled ? (
                          <ChevronRight size={14} />
                        ) : (
                          <Play size={14} />
                        )}{" "}
                        {time(c.start)}
                        {c.estimated && <span className="font-normal text-muted">{tr("Ước tính")}</span>}
                      </span>
                      <span lang="ja" className="block text-lg leading-8">
                        <Japanese cue={c} parts={readings?.get(c.id)} />
                      </span>
                      {showVi && c.vi && <span className="text-sm text-muted">{c.vi}</span>}
                    </button>
                  </li>
                ))}
              </ol>
              {!guest && (
                <div className="mt-3 flex flex-wrap gap-1">
                  <Button variant="ghost" onClick={() => void download(false)}>
                    <Download />
                    WebVTT
                  </Button>
                  <Button variant="ghost" onClick={() => void download(true)}>
                    <Download />
                    SRT
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
      {edit && (
        <Edit
          source={source}
          selected={active}
          preview={(c) => jump(c, true)}
          close={endEdit}
          accept={(rows) => {
            endEdit();
            job.current = null;
            setSource({
              ...source,
              cues: rows,
              version: version + 1,
              bookmark: rows.some((c) => c.id === source.bookmark) ? source.bookmark : null,
            });
            setStatus("Đã lưu phụ đề.");
          }}
        />
      )}
    </div>
  );
}
