"use client";
import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useJapaneseSpeech } from "../lesson/speech";
import { Volume2, Layers, ArrowRight, RotateCcw, Check, RefreshCw, Settings2, Undo2, Pause } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Flashcard } from "@/components/ui/flashcard";
import { FujiBackdrop } from "@/components/ui/fuji-backdrop";
import { Japanese, useActivity } from "@/features/study/workspace";
import { SaveStatusBadge } from "@/features/sync/save-status";
import { useOnline } from "@/features/sync/use-online";
import { reveal } from "./actions";
import { suspendCard, undoGrade } from "./scheduling";
import { due, phases, ratings as labels, type Grade, queue, receipt, type Queue, type ReviewEvent, type Answer } from "./model";
import { Cue } from "./cue";
import { Waiting } from "./waiting";
import { speechKey, gradeKey, isUndoKey } from "./shortcuts";

type Rating = ReviewEvent["rating"];
type Problem = "stale" | "retry" | "load" | "flip";
export function StudyCards({ initial, deckId }: { initial: Queue; deckId?: string }) {
  const tr = useI18n();
  const [batch, setBatch] = useState(initial);
  const [back, setBack] = useState<(Answer & { intervals: string[] }) | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [incidentCode, setIncidentCode] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [last, setLast] = useState<string | { due: string }>("");
  const [recent, setRecent] = useState<Grade | null>(null);
  const [undoProblem, setUndoProblem] = useState("");
  const requestId = useRef<string | null>(null);
  const pending = useRef<ReviewEvent | null>(null);
  const lock = useRef(false);
  const focus = useRef<HTMLButtonElement>(null);
  const card = batch.cards[0];
  const speech = useJapaneseSpeech(card?.id);
  const word = back?.reading || (card?.direction === "ja" && (!card.kind || card.kind === "basic") ? card.front : "");
  const example = back?.examples[0]?.ja;
  const activityFailed = useActivity();
  const online = useOnline();

  useEffect(() => {
    if (problem !== "retry") return;
    const guard = (e: BeforeUnloadEvent) => {
      if (pending.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [problem]);
  async function run(task: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setWorking(true);
    try {
      await task();
    } finally {
      lock.current = false;
      setWorking(false);
    }
  }
  async function reload() {
    try {
      const scope = deckId ? "&deck_id=" + deckId : "";
      const res = await fetch("/api/v1/reviews/queue?limit=1" + scope, { cache: "no-store" });
      if (!res.ok) throw Error();
      const fresh = queue.parse(await res.json());
      setBatch(fresh);
      setBack(null);
      setProblem(null);
      requestAnimationFrame(() => focus.current?.focus({ preventScroll: true }));
    } catch {
      setProblem("load");
    }
  }
  async function flip() {
    await run(async () => {
      const data = await reveal(card.id, card.version).catch(() => null);
      setBack(data);
      setProblem(data ? null : "flip");
    });
  }
  async function grade(rating: Rating) {
    if (!back || problem || lock.current || undoProblem) return;
    pending.current ??= { event_id: crypto.randomUUID(), card_id: card.id, version: card.version, rating };
    await send();
  }
  async function send() {
    await run(async () => {
      try {
        const res = await fetch("/api/v1/reviews", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(pending.current),
        });
        if (res.status === 409 || res.status === 403) {
          pending.current = null;
          setProblem("stale");
          return;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => null)) as { incident_code?: string | null } | null;
          setIncidentCode(body?.incident_code ?? null);
          throw Error();
        }
        const result = receipt.parse(await res.json());
        pending.current = null;
        setIncidentCode(null);
        setRecent(result);
        requestId.current = null;
        setUndoProblem("");
        setLast({ due: result.due_at });
        await reload();
        window.dispatchEvent(new Event("hanami:reviewed"));
      } catch {
        setProblem("retry");
      }
    });
  }
  const canCorrect = recent && problem !== "retry" && problem !== "stale";
  async function correct(suspend = false) {
    if (!canCorrect) return;
    await run(async () => {
      const { card_id, version, event_id } = recent;
      try {
        if (suspend) {
          if (!await suspendCard({ card_id, version, suspended: true })) throw Error();
        } else {
          requestId.current ??= crypto.randomUUID();
          const status = await undoGrade({ card_id, version, event_id, request_id: requestId.current });
          if (status === "retry") throw Error();
          if (status === "stale") {
            setRecent(null);
            setLast("");
            setUndoProblem("");
            setProblem("stale");
            return;
          }
        }
        setLast(suspend ? "Đã tạm ngưng thẻ. Bật lại trong Bộ thẻ." : "Đã hoàn tác và khôi phục lịch ôn.");
        setRecent(null);
        setUndoProblem("");
        await reload();
        window.dispatchEvent(new Event("hanami:reviewed"));
      } catch {
        setUndoProblem("Chưa xác nhận thay đổi. Hãy thử lại hoặc tải lại trang để kiểm tra.");
      }
    });
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (speechKey(e) && !lock.current) {
        const text = e.shiftKey ? example : word;
        if (text) {e.preventDefault();speech.play(text);}
        return;
      }
      if (canCorrect && !lock.current && isUndoKey(e)) {
        e.preventDefault();
        void correct();
        return;
      }
      if (!back || problem || lock.current || undoProblem) return;
      const rating = gradeKey(e);
      if (rating) {
        e.preventDefault();
        void grade(rating);
      }
    }
    window.addEventListener("keydown", keyboard);
    return () => window.removeEventListener("keydown", keyboard);
  });
  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="kicker max-sm:hidden">{tr("Ghi nhớ mỗi ngày")}</p>
          <h1>{tr("Ôn thẻ")}</h1>
          <Link href="/on-the" className="inline-flex min-h-11 items-center text-sm text-accent">
            {tr("Về cây bộ thẻ")}
          </Link>
        </div>
        <Link prefetch={false} href={deckId ? "/bo-the?deck=" + deckId : "/bo-the"} className={buttonVariants({ variant: "outline" })}>
          <Layers />
          {tr("Bộ thẻ")}
        </Link>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <b>{batch.total - batch.new - (batch.learning ?? 0)} {tr("đến hạn")}</b>
        {!!batch.learning && <span className="text-accent">{batch.learning} {tr("đang học")}</span>}
        <span className="text-ink-blue">{batch.new} {tr("mới")}</span>
        <Link
          prefetch={false}
          href="/bo-the#moi"
          className="ml-auto inline-flex min-h-11 items-center gap-2 text-muted hover:text-accent"
        >
          <Settings2 size={16} />
          {batch.used}/{batch.limit} {tr("thẻ mới hôm nay")}
        </Link>
      </div>
      {card ? (
        <section className="flash-section personal-study" aria-label={tr("Thẻ hiện tại")}>
          <Flashcard
            cardKey={card.id}
            flipped={!!back}
            stacked={batch.total > 1}
            canFlip={!working && !problem}
            onFlip={() => void flip()}
            front={
              <>
                <div className="flash-meta">
                  <span className="font-semibold text-muted">{card.deck}</span>
                  <span className="shrink-0 rounded-lg bg-tint px-3 py-1 font-medium text-accent">
                    {tr(phases[card.state])}
                  </span>
                </div>
                <div className="flash-main overflow-auto">
                  <Cue card={card} />
                </div>
                <div className="flash-foot">
                  <p className="mb-3 text-sm text-muted">
                    {card.kind === "cloze" ? tr("Điền phần còn thiếu trước khi lật.") :
                      card.kind === "audio" ? tr("Nghe và nhắc lại câu trước khi lật.") :
                        card.direction === "ja" && card.kind !== "image" ? tr("Thử nhớ nghĩa tiếng Việt trước khi lật.") : tr("Thử nhớ từ tiếng Nhật trước khi lật.")}
                  </p>
                  <Button ref={focus} disabled={working || !!problem} onClick={flip}>
                    {tr("Xem đáp án")} <ArrowRight />
                  </Button>
                  <p className="flash-hint">{tr("Hoặc vuốt thẻ sang trái hay phải để lật.")}</p>
                </div>
              </>
            }
            back={
              back && (
                <>
                  <div className="flash-meta">
                    <span className="font-semibold text-muted">{card.deck}</span>
                    <span className="shrink-0 rounded-lg bg-tint px-3 py-1 font-medium text-accent">
                      {tr(phases[card.state])}
                    </span>
                  </div>
                  <div className="flash-scroll" tabIndex={0}>
                    <div className="card-answer">
                      <p className="flash-prompt-mini" lang={card.kind === "cloze" ? "ja" : card.direction}>
                        {card.front}
                      </p>
                      {card.kind && card.kind !== "basic" ? (
                        <>
                          <p lang="ja" className="mb-2 text-2xl">{back.surface}</p>
                          {back.reading !== back.surface && <p lang="ja" className="text-accent">{back.reading}</p>}
                          <p>{back.gloss}</p>
                        </>
                      ) : card.direction === "ja" ? (
                        <>
                          <p lang="ja" className="text-lg font-medium text-accent">
                            {back.reading}
                          </p>
                          <p className="mb-3 text-xl font-semibold">{back.gloss}</p>
                        </>
                      ) : (
                        <p className="mb-3 pt-2 text-3xl font-semibold">
                          <Japanese surface={back.surface} reading={back.reading} />
                          {!/[一-龯々]/.test(back.surface) && back.reading !== back.surface && (
                            <span lang="ja" className="ml-2 text-lg text-accent">
                              {back.reading}
                            </span>
                          )}
                        </p>
                      )}
                      {back.examples.map((ex, i) => (
                        <div className="mb-2" key={i}>
                          <p lang="ja">{ex.ja}</p>
                          <p className="text-sm text-muted">{ex.vi}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )
            }
          />
          <div className="grade-strip timed-grades" aria-label={tr("Tự đánh giá")}>
            {labels.map((name, i) => (
              <Button
                key={name}
                variant="outline"
                className={"grade grade-" + i}
                disabled={!back || working || !!problem || !!undoProblem}
                aria-keyshortcuts={String(i + 1)}
                aria-describedby={"interval-" + i}
                onClick={() => grade((i + 1) as Rating)}
              >
                <span id={"interval-" + i} className="grade-time" aria-hidden="true">{tr.duration(back?.intervals[i] ?? " ")}</span>
                <span className="flex items-center gap-1"><kbd aria-hidden="true">{i + 1}</kbd>{tr(name)}</span>
              </Button>
            ))}
          </div>
          <div className="flex min-h-12 flex-wrap items-center justify-center gap-1">
            {word && <Button size="small" variant="ghost" aria-keyshortcuts="R" onClick={() => speech.play(word)}><Volume2 /> {tr("Nghe từ · R")}</Button>}
            {example && <Button size="small" variant="ghost" aria-keyshortcuts="Shift+R" onClick={() => speech.play(example)}><Volume2 /> {tr("Nghe ví dụ · Shift + R")}</Button>}
            {speech.error && <p role="status" className="text-sm text-accent">{tr(speech.error)}</p>}
          </div>
        </section>
      ) : (
        <section className="goal-view">
          <FujiBackdrop className="fuji-goal-view" />
          {(!batch.next || !batch.server_now || Date.parse(batch.next) - Date.parse(batch.server_now) > 3600000) && (
            <span className="goal-done-badge" aria-hidden="true">
              <Check size={22} />
            </span>
          )}
          <h2>{batch.next && batch.server_now && Date.parse(batch.next) - Date.parse(batch.server_now) <= 3600000 ?
            tr("Đang chờ lượt ôn tiếp theo") : batch.waiting ? tr("Đã đạt giới hạn thẻ mới") : tr("Bạn đã ôn hết thẻ đến hạn")}</h2>
          <p className="mt-2 max-w-sm text-sm">
            {batch.next
              ? (tr("Lần ôn tiếp theo lúc") + " ") + due(batch.next, batch.timezone, tr.locale) + "."
              : batch.waiting
                ? (tr("Còn") + " ") + batch.waiting + (" " + tr("thẻ mới. Bạn có thể điều chỉnh giới hạn trong Bộ thẻ."))
                : tr("Thêm từ khi tra cứu hoặc tự tạo thẻ trong bộ của bạn.")}
          </p>
          <Waiting key={batch.server_now ?? batch.next} batch={batch} paused={working || !!problem || !!undoProblem} resume={() => void run(reload)} />
          <div className="mt-6 flex flex-wrap gap-2">
            <Link prefetch={false} href={deckId ? "/bo-the?deck=" + deckId : "/bo-the"} className={buttonVariants()}>
              <Layers />
              {tr("Quản lý bộ thẻ")}
            </Link>
            <Button disabled={working} variant="outline" onClick={() => run(reload)}>
              <RefreshCw />
              {tr("Cập nhật")}
            </Button>
          </div>
        </section>
      )}
      <p className="mt-4 text-center text-sm text-success" role="status">
        {working ? tr("Đang cập nhật…") : typeof last === "string" ? tr(last)
          : tr("Đã lưu · Ôn lại lúc {0}", due(last.due, batch.timezone, tr.locale))}
      </p>
      {canCorrect && (
        <div className="mt-2 text-center text-sm">
          {recent.leech && (
            <div className="mb-2 rounded-xl bg-soft p-3">
              <p>{tr("Bạn vừa chọn Quên 4 lần liên tiếp cho thẻ này. Thử đổi ví dụ, tách nghĩa hoặc tạm ngưng thẻ.")}</p>
              <Button variant="ghost" disabled={working || !!undoProblem} onClick={() => correct(true)}>
                <Pause /> {tr("Tạm ngưng thẻ vừa chấm")}
              </Button>
              <Button variant="ghost" disabled={working} onClick={() => setRecent({ ...recent, leech: false })}>{tr("Bỏ qua")}</Button>
            </div>
          )}
          <Button variant="outline" disabled={working} onClick={() => correct()}
            aria-keyshortcuts="Control+Z" title={tr("Hoàn tác lần chấm vừa rồi (Ctrl + Z)")}>
            <Undo2 /> {tr("Hoàn tác lần chấm")}
            <kbd aria-hidden="true" className="hidden text-xs sm:inline">Ctrl + Z</kbd>
          </Button>
          {undoProblem && <p role="alert">{tr(undoProblem)} <button className="min-h-11 underline"
            onClick={() => window.location.reload()}>{tr("Tải lại")}</button></p>}
        </div>
      )}
      {problem && (
        <div role="alert" className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm">
          <SaveStatusBadge
            status={
              problem === "stale"
                ? "conflict"
                : problem === "retry"
                  ? online
                    ? "unconfirmed"
                    : "offline"
                  : "error"
            }
            detail={
              {
                stale: "Thẻ đã thay đổi hoặc không còn đến hạn.",
                retry: "Chưa xác nhận được lần chấm. Hãy gửi lại để kiểm tra.",
                load: "Chưa tải được hàng đợi.",
                flip: "Chưa mở được thẻ. Hãy cập nhật hàng đợi.",
              }[problem]
            }
            incidentCode={incidentCode}
            onRetry={problem === "retry" ? () => void send() : undefined}
            retryLabel="Gửi lại"
            onReload={problem === "stale" ? () => void run(reload) : undefined}
            reloadLabel="Cập nhật"
          />
          {(problem === "load" || problem === "flip") && (
            <Button variant="soft" disabled={working} onClick={() => run(reload)}>
              <RotateCcw />
              {tr("Cập nhật")}
            </Button>
          )}
        </div>
      )}
      {activityFailed && (
        <div className="mt-2 flex justify-center">
          <SaveStatusBadge status="offline" detail="Chưa lưu được thời gian học." />
        </div>
      )}
    </div>
  );
}
