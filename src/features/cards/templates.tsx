"use client";
import { useI18n } from "@/i18n/client";
import Image from "next/image";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { recordings } from "./manage";
import { cloze, type Clip } from "./operations";

async function resize(file: File) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 4 * 1024 * 1024) throw Error();
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 640 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error();
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [.8, .55, .35]) {
      const uri = canvas.toDataURL("image/webp", quality);
      if (uri.startsWith("data:image/webp;") && uri.length <= 180000) return uri;
    }
    throw Error();
  } finally { bitmap.close(); }
}

export function Templates({ deck, submit }: { deck: string; submit: (input: Record<string, unknown>) => void }) {
  const tr = useI18n();
  const [kind, setKind] = useState("cloze");
  const [clips, setClips] = useState<Clip[]>();
  const [asset, setAsset] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [surface, setSurface] = useState("");
  const [reading, setReading] = useState("");
  const [gloss, setGloss] = useState("");
  const marked = cloze(surface);
  const clip = clips?.find((line) => line.asset === asset);
  const valid = kind === "audio" ? clip && loaded : gloss.trim() &&
    (kind === "cloze" ? marked : surface.trim() && reading.trim() && image);
  return <div className="grid gap-4 text-sm">
    <label className="account">{tr("Kiểu thẻ")}
      <select value={kind} onChange={(e) => {
        const next = e.target.value;
        setKind(next); setError(""); setLoaded(false); setAsset(""); setSurface(""); setGloss("");
        if (next === "audio") void recordings().then(setClips).catch(() => setClips([]));
      }}>
        <option value="cloze">{tr("Điền khuyết")}</option>
        <option value="audio">{tr("Nghe → Chữ")}</option>
        <option value="image">{tr("Ảnh → Từ")}</option>
      </select>
    </label>
    {kind === "audio" ? <>
      <label className="account">{tr("Câu hội thoại đã xuất bản")}
        <select value={asset} onChange={(e) => { setAsset(e.target.value); setLoaded(false); setError(""); }}>
          <option value="">{!clips ? tr("Đang tải…") : clips.length ? tr("Chọn câu") : tr("Không có bản thu khả dụng")}</option>
          {clips?.map((x) => <option key={x.asset} value={x.asset} lang="ja">{x.lesson} · {x.ja}</option>)}
        </select>
      </label>
    </> : <>
      {kind === "image" && <label className="account">{tr("Ảnh bạn có quyền sử dụng · PNG, JPEG, WebP tới 4 MB")}
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
          setImage(""); setError("");
          const file = e.target.files?.[0];
          if (!file) return;
          try { setImage(await resize(file)); } catch { setError("Không xử lý được ảnh. Thử ảnh nhỏ hơn."); }
        }} />
      </label>}
      <label className="account">{kind === "cloze" ? tr("Đánh dấu 1–2 chỗ trống bằng [[…]]") : tr("Chữ tiếng Nhật")}
        <input lang="ja" maxLength={kind === "cloze" ? 308 : 300} placeholder={kind === "cloze" ? "… [[ ]] …" : ""}
          value={surface} onChange={(e) => setSurface(e.target.value)} />
      </label>
      {kind === "image" && <label className="account">{tr("Cách đọc")}
        <input lang="ja" maxLength={300} value={reading} onChange={(e) => setReading(e.target.value)} />
      </label>}
      <label className="account">{tr("Nghĩa tiếng Việt")}
        <input maxLength={500} value={gloss} onChange={(e) => setGloss(e.target.value)} />
      </label>
    </>}
    <div className="grid gap-3 rounded-xl bg-soft p-4 wrap-anywhere">
      <b>{tr("Mặt trước")}</b>
      {kind === "audio" ? clip && <audio className="w-full" key={asset} controls preload="auto" src={"/am-thanh/" + asset}
        onCanPlay={() => setLoaded(true)} onError={() => { setLoaded(false); setError("Không mở được bản thu này."); }} />
        : kind === "image" ? image && <Image unoptimized width={200} height={140} src={image} alt={tr("Ảnh gợi nhớ")} className="max-h-40 w-auto" />
        : marked ? marked.cues.map((q, i) => <p key={i} className="text-lg" lang="ja">{q}</p>) : tr("Mỗi chỗ trống sẽ tạo một thẻ riêng.")}
      <b className="border-t pt-3">{tr("Mặt sau")}</b>
      <p lang="ja" className="text-lg">{kind === "audio" ? clip?.ja : kind === "cloze" ? marked?.surface : surface}</p>
      {kind === "image" && <p lang="ja">{reading}</p>}
      <p>{kind === "audio" ? clip?.vi : gloss}</p>
    </div>
    {error && <p role="alert">{tr(error)}</p>}
    <Button disabled={!valid} onClick={() => submit({ action: "template", kind, deck,
      ...(kind === "audio" ? { media: asset } : kind === "cloze" ? { marked: surface, gloss } :
        { media: image, surface, reading, gloss }) })}>
      {tr("Tạo {0}", tr.cards(kind === "cloze" && marked ? marked.cues.length : 1))}
    </Button>
  </div>;
}
