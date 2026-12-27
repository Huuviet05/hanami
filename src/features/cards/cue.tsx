import { useI18n } from "@/i18n/client";
import Image from "next/image";
import { directions, type Direction, type Note } from "./model";

export function cueName(kind: Note["kind"], direction: Direction) {
  if (kind === "audio") return "Nghe → Chữ";
  if (kind === "image") return "Ảnh → Từ";
  if (kind === "cloze") return "Điền khuyết " + (direction === "ja" ? "1" : "2");
  return directions[direction];
}

export function Cue({ card }: { card: {
  id: string; kind?: Note["kind"]; direction: Direction; front: string; audio?: string | null;
} }) {
  const tr = useI18n();
  return <>
    <p className="text-sm text-muted">{tr(cueName(card.kind, card.direction))}</p>
    {card.kind === "audio" && card.audio ?
      <audio className="mt-3 w-full max-w-xs" controls preload="metadata"
        aria-label={tr("Nghe câu tiếng Nhật")} src={"/am-thanh/" + card.audio} /> :
      card.kind === "image" ?
        <Image width={240} height={160} unoptimized src={"/api/v1/card-image/" + card.id}
          className="mt-2 max-h-36 w-auto max-w-full object-contain" alt={tr("Hình gợi nhớ từ")} /> :
        <h2 className={"my-2 leading-snug " + (card.front.length > 25 ? "text-lg" : "text-[clamp(1.75rem,5vw,2.75rem)]")}
          lang={card.kind === "cloze" ? "ja" : card.direction}>{card.front}</h2>}
  </>;
}
