"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAssetSize, type CmsAsset } from "./cms-types";
import { fileSizeError, uploadMB } from "./upload-limits";

type UploadState = "idle" | "uploading" | "ok" | "duplicate" | "error";

export function AssetManager({
  initialAssets,
  onUploaded,
  onSelect,
  pickerBucket,
  compact = false,
}: {
  initialAssets: CmsAsset[];
  onUploaded?: (asset: CmsAsset) => void;
  onSelect?: (bucket: "lesson-audio" | "lesson-media", name: string) => void;
  pickerBucket?: "lesson-audio" | "lesson-media";
  compact?: boolean;
}) {
  const tr = useI18n();
  const [assets, setAssets] = useState<CmsAsset[]>(initialAssets);
  const [bucket, setBucket] = useState<"lesson-audio" | "lesson-media">(pickerBucket ?? "lesson-audio");
  const [query, setQuery] = useState("");
  const [filterBucket, setFilterBucket] = useState<"all" | "lesson-audio" | "lesson-media">(
    pickerBucket ?? "all",
  );
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadState, setUploadState] = useState<UploadState>("idle");
  const [uploadMsg, setUploadMsg] = useState<string | [string, ...Array<string | number>]>("");
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function pickFile(next: File | null) {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(next);
    setUploadState("idle");
    setUploadMsg("");
    if (!next) {
      setPreviewUrl(null);
      return;
    }
    const ext = next.name.split(".").pop()?.toLowerCase() ?? "";
    if (["png", "jpg", "jpeg", "webp"].includes(ext)) setBucket("lesson-media");
    else if (["mp3", "wav"].includes(ext)) setBucket("lesson-audio");
    setPreviewUrl(URL.createObjectURL(next));
  }

  const targetBucket = pickerBucket ?? bucket;
  const duplicateLocal = file ? assets.some((a) => a.bucket === targetBucket && a.name === file.name) : false;

  async function refreshList() {
    setLoadingList(true);
    setListError(false);
    try {
      const res = await fetch("/api/v1/admin/assets", { cache: "no-store" });
      if (!res.ok) throw Error();
      const json = (await res.json()) as { items?: CmsAsset[] };
      setAssets(json.items ?? []);
    } catch {
      setListError(true);
    } finally {
      setLoadingList(false);
    }
  }

  async function handleUpload() {
    if (!file || uploadState === "uploading") return;
    const limit = targetBucket === "lesson-audio" ? uploadMB.audio : uploadMB.image;
    const sizeError = fileSizeError(file.size, limit);
    if (sizeError) {
      setUploadState("error");
      setUploadMsg(["Tệp vượt giới hạn {0} MB. Hãy giảm dung lượng hoặc chia nhỏ dữ liệu trước khi tải lên.", limit]);
      return;
    }
    if (duplicateLocal) {
      setUploadState("duplicate");
      setUploadMsg(["Tệp {0} đã tồn tại trong {1}. Đổi tên tệp để không ghi đè.", file.name, targetBucket]);
      return;
    }
    setUploadState("uploading");
    setUploadMsg("Đang tải tệp lên Supabase Storage…");
    try {
      const form = new FormData();
      form.append("bucket", targetBucket);
      form.append("file", file);
      const res = await fetch("/api/v1/admin/assets", { method: "POST", body: form });
      const data = (await res.json().catch(() => null)) as (CmsAsset & { message_vi?: string }) | null;
      if (res.status === 409) {
        setUploadState("duplicate");
        setUploadMsg(data?.message_vi ?? "Tệp đã tồn tại, không tự ghi đè.");
        return;
      }
      if (!res.ok || !data?.name) {
        setUploadState("error");
        setUploadMsg(data?.message_vi ?? "Chưa tải tệp lên được. Nhấn Thử lại.");
        return;
      }
      const created: CmsAsset = {
        bucket: data.bucket,
        name: data.name,
        mimetype: data.mimetype,
        size: data.size,
        created_at: data.created_at ?? new Date().toISOString(),
      };
      setAssets((prev) => [created, ...prev.filter((a) => !(a.bucket === created.bucket && a.name === created.name))]);
      setUploadState("ok");
      setUploadMsg(["Đã tải lên {0} ({1}).", created.name, formatAssetSize(created.size)]);
      onUploaded?.(created);
      onSelect?.(created.bucket, created.name);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
    } catch {
      setUploadState("error");
      setUploadMsg("Mất kết nối khi tải lên. Tệp vẫn được giữ để bạn thử lại.");
    }
  }

  const normalized = query.trim().toLowerCase();
  const visible = assets.filter((a) => {
    if (filterBucket !== "all" && a.bucket !== filterBucket) return false;
    if (normalized && !a.name.toLowerCase().includes(normalized)) return false;
    return true;
  });

  return (
    <div className="grid gap-5">
      <div
        className="cms-dropzone"
        data-active={dragActive || undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          pickFile(e.dataTransfer.files[0] ?? null);
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="grid gap-1">
            <p className="flex items-center gap-2 font-semibold">
              <Upload size={18} className="text-accent" />
              {tr("Kéo thả hoặc chọn tệp")} {pickerBucket === "lesson-audio" ? tr("âm thanh") : pickerBucket === "lesson-media" ? tr("hình ảnh") : tr("âm thanh / hình ảnh")}
            </p>
            <p className="text-xs text-muted">
              {tr("MP3/WAV tối đa")} {uploadMB.audio} {tr("MB · PNG/JPEG/WebP tối đa")} {uploadMB.image} {tr("MB · Không ghi đè tệp đã tồn tại.")}
            </p>
          </div>
          {!pickerBucket && (
            <label className="setup-field !min-w-44">
              <span className="sr-only">{tr("Kho đích")}</span>
              <select
                value={bucket}
                onChange={(e) => setBucket(e.target.value === "lesson-media" ? "lesson-media" : "lesson-audio")}
              >
                <option value="lesson-audio">{tr("Kho âm thanh (lesson-audio)")}</option>
                <option value="lesson-media">{tr("Kho hình ảnh (lesson-media)")}</option>
              </select>
            </label>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          className="ops-input mt-3"
          accept={
            pickerBucket === "lesson-audio"
              ? ".mp3,.wav"
              : pickerBucket === "lesson-media"
                ? ".png,.jpg,.jpeg,.webp"
                : ".mp3,.wav,.png,.jpg,.jpeg,.webp"
          }
          onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
        />

        {file && (
          <div className="mt-4 grid gap-3 rounded-xl border bg-panel p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <div className="flex flex-wrap items-center gap-2">
                {targetBucket === "lesson-audio" ? <FileAudio size={17} className="text-ink-blue" /> : <ImageIcon size={17} className="text-ink-blue" />}
                <strong className="break-all">{file.name}</strong>
                <span className="text-xs text-muted tabular">
                  {formatAssetSize(file.size)} · {file.type || tr("không rõ MIME")}
                </span>
              </div>
              {duplicateLocal && (
                <span className="status-badge" data-tone="wrong">
                  <AlertTriangle size={14} /> {tr("Trùng tên tệp")}
                </span>
              )}
            </div>

            {previewUrl && targetBucket === "lesson-audio" && (
              <audio src={previewUrl} controls preload="metadata" className="w-full" aria-label={tr("Nghe thử tệp trước khi tải lên")} />
            )}
            {previewUrl && targetBucket === "lesson-media" && (
              // Local blob preview before upload; cannot use next/image for ephemeral object URLs.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt={tr("Xem trước {0}", file.name)}
                className="max-h-48 w-auto rounded-lg border object-contain"
              />
            )}

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={uploadState === "uploading" || duplicateLocal}
                onClick={() => void handleUpload()}
              >
                <Upload size={16} />
                {uploadState === "uploading" ? tr("Đang tải lên…") : uploadState === "error" ? tr("Thử lại tải lên") : tr("Xác nhận tải lên")}
              </Button>
              <Button type="button" variant="outline" onClick={() => pickFile(null)}>
                {tr("Bỏ chọn")}
              </Button>
            </div>
          </div>
        )}

        {uploadMsg && (
          <p
            role={uploadState === "error" || uploadState === "duplicate" ? "alert" : "status"}
            className={`mt-3 flex items-center gap-2 text-sm font-medium ${
              uploadState === "ok"
                ? "text-success"
                : uploadState === "error" || uploadState === "duplicate"
                  ? "text-accent"
                  : "text-muted"
            }`}
          >
            {uploadState === "ok" ? <CheckCircle2 size={16} /> : uploadState === "error" || uploadState === "duplicate" ? <AlertTriangle size={16} /> : null}
            <span>{typeof uploadMsg === "string" ? diagnosticError(tr, uploadMsg) : tr(...uploadMsg)}</span>
          </p>
        )}
      </div>

      <div className="grid gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-48">
              <span className="sr-only">{tr("Tìm tên tệp")}</span>
              <Search size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
              <input
                className="ops-input !mt-0 !pl-9"
                placeholder={tr("Tìm tên tệp…")}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {!pickerBucket && (
              <label className="setup-field">
                <span className="sr-only">{tr("Lọc kho")}</span>
                <select
                  value={filterBucket}
                  onChange={(e) => setFilterBucket(e.target.value as "all" | "lesson-audio" | "lesson-media")}
                >
                  <option value="all">{tr("Tất cả kho (")}{assets.length})</option>
                  <option value="lesson-audio">{tr("Âm thanh (")}{assets.filter((a) => a.bucket === "lesson-audio").length})</option>
                  <option value="lesson-media">{tr("Hình ảnh (")}{assets.filter((a) => a.bucket === "lesson-media").length})</option>
                </select>
              </label>
            )}
          </div>
          <Button type="button" variant="outline" size="small" disabled={loadingList} onClick={() => void refreshList()}>
            <RefreshCw size={15} />
            {loadingList ? tr("Đang tải…") : tr("Làm mới")}
          </Button>
        </div>

        {listError && (
          <p role="alert" className="text-sm text-accent">
            {tr("Chưa làm mới được danh sách tài nguyên. Nhấn Làm mới để thử lại.")}
          </p>
        )}

        {visible.length === 0 ? (
          <p className="rounded-xl border border-dashed p-5 text-center text-sm text-muted">
            {assets.length === 0
              ? tr("Chưa có tệp nào trong kho lưu trữ.")
              : tr("Không tìm thấy tệp khớp từ khóa.")}
          </p>
        ) : (
          <div className={compact ? "grid gap-2" : "grid gap-3 md:grid-cols-2"}>
            {visible.map((asset) => (
              <article key={`${asset.bucket}/${asset.name}`} className="surface grid gap-2 p-3.5 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <strong className="flex items-center gap-1.5 break-all">
                      {asset.bucket === "lesson-audio" ? (
                        <FileAudio size={15} className="shrink-0 text-ink-blue" />
                      ) : (
                        <ImageIcon size={15} className="shrink-0 text-ink-blue" />
                      )}
                      {asset.name}
                    </strong>
                    <p className="text-xs text-muted tabular">
                      {asset.bucket} · {asset.mimetype} · {formatAssetSize(asset.size)}
                    </p>
                  </div>
                  {onSelect && (
                    <Button
                      type="button"
                      size="small"
                      variant="soft"
                      onClick={() => onSelect(asset.bucket, asset.name)}
                    >
                      {tr("Chọn tệp")}
                    </Button>
                  )}
                </div>
                {asset.bucket === "lesson-audio" ? (
                  <audio src={`/am-thanh/${asset.name}`} controls preload="none" className="w-full" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={`/hinh-anh/${asset.name}`}
                    alt={asset.name}
                    className="max-h-36 w-auto rounded-lg border object-contain"
                    loading="lazy"
                  />
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
