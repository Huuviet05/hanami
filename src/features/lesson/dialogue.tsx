import { useI18n } from "@/i18n/client";
import { useState } from "react";
import { Eye, EyeOff, Square, Store, Volume2, UserRound, X } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/progress/store";
import type { Lesson } from "./model";
import { Waveform } from "@/components/ui/waveform";
import { VoiceCreditFooter } from "./voice-credit";
import { usePreviewAudio } from "./preview-audio";
import { WordDetail, WordPreview } from "./word";

function Line({
  item,
  word,
  guest,
  audio,
  onOpen,
}: {
  item: Lesson["dialogue"][number];
  word: Lesson["word"];
  guest: boolean;
  audio: ReturnType<typeof usePreviewAudio>;
  onOpen: () => void;
}) {
  const tr = useI18n();
  const [translated, setTranslated] = useState(false);
  const { data } = useSession();
  const playing = audio.playing === item.audio_asset_id;
  const failed = audio.error === item.audio_asset_id;
  const term = item.terms.find((t) => t.sense_id === word.id);
  const parts = term ? item.ja.split(term.surface) : [item.ja];
  return (
    <article className="line">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="speaker">
          {guest ? <UserRound size={17} /> : <Store size={17} />}
          {item.speaker_vi}
        </h3>
        <div className="flex items-center gap-2">
          {playing && <Waveform playing className="text-accent" />}
          <Button
            className="min-h-11 min-w-11 rounded-full"
            variant="soft"
            size="icon"
            aria-label={(playing ? (tr("Dừng") + " ") : failed ? (tr("Thử nghe lại") + " ") : tr("Nghe") + " ") + item.speaker_vi.toLowerCase()}
            onClick={() => void audio.toggle(item.audio_asset_id)}
          >
            {playing ? <Square /> : <Volume2 />}
          </Button>
        </div>
      </div>
      {failed && <p role="alert" className="text-sm text-accent">{tr("Chưa phát được câu này. Nhấn nút nghe để thử lại.")}</p>}
      <p lang="ja" className="sentence">
        {parts[0]}
        {term && (
          <>
            <button className="word-link" aria-label={term.surface} onClick={onOpen}>
              {data.furigana ? (
                <ruby>
                  {term.surface}
                  <rt>{word.reading}</rt>
                </ruby>
              ) : (
                term.surface
              )}
            </button>
            {parts[1]}
          </>
        )}
      </p>
      {translated && <p className="translation">{item.vi}</p>}
      <Button
        variant="ghost"
        className="-ml-3 text-sm font-medium"
        size="small"
        aria-expanded={translated}
        onClick={() => setTranslated(!translated)}
      >
        {translated ? (
          <>
            <EyeOff />
            {tr("Ẩn bản dịch")}
          </>
        ) : (
          <>
            <Eye />
            {tr("Hiện bản dịch")}
          </>
        )}
      </Button>
    </article>
  );
}

export function Dialogue({ lesson }: { lesson: Lesson }) {
  const tr = useI18n();
  const { data, update } = useSession();
  const audio = usePreviewAudio();
  const [detail, setDetail] = useState<"aside" | "dialog" | null>(null);
  const close = () => setDetail(null);
  function show() {
    if (!data.opened) update({ opened: true });
    setDetail(matchMedia("(max-width: 820px)").matches ? "dialog" : "aside");
  }
  return (
    <div className="reader-grid">
      <section className="surface reader-body">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
          <h2>{tr("Hội thoại")}</h2>
        </div>
        {lesson.dialogue.map((item) => (
          <Line
            key={item.id}
            item={item}
            audio={audio}
            word={lesson.word}
            guest={item.speaker_vi === lesson.dialogue[0].speaker_vi}
            onOpen={show}
          />
        ))}
      </section>
      <aside className="surface reader-body lookup" aria-live="polite">
        <div className="mb-2 flex items-center justify-between">
          <h2>{tr("Từ trong bài")}</h2>
          {detail === "aside" && (
            <Button size="icon" variant="ghost" className="-my-2" aria-label={tr("Đóng nghĩa")} onClick={close}>
              <X />
            </Button>
          )}
        </div>
        {detail === "aside" ? (
          <WordDetail word={lesson.word} />
        ) : (
          <WordPreview word={lesson.word} onOpen={show} />
        )}
      </aside>
      <Dialog open={detail === "dialog"} title={tr("Từ trong bài")} onClose={close}>
        <WordDetail word={lesson.word} />
      </Dialog>
      <VoiceCreditFooter assets={lesson.dialogue.map((l) => l.audio_asset_id)} className="md:col-span-2 !mt-2" />
    </div>
  );
}
