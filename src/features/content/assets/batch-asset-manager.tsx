"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAssetSize, type CmsAsset } from "../cms-types";
import { fileSizeError, uploadMB } from "../upload-limits";
import { ENTITY_LABELS_VI, type LibraryEntityType } from "../shared/types";

type QueueStatus = "pending" | "uploading" | "done" | "duplicate" | "error" | "cancelled";

type QueueEntry = {
  id: string;
  file: File;
  bucket: "lesson-audio" | "lesson-media";
  previewUrl: string;
  status: QueueStatus;
  message: string;
};

type MatchRow = {
  item_id: string;
  item_type: LibraryEntityType;
  code: string;
  primary_text: string;
  asset_name: string;
  bucket: "lesson-audio" | "lesson-media";
  match_kind?: "declared" | "code_stem";
};

type MatchPayload = {
  matches: MatchRow[];
  suggestions?: MatchRow[];
  orphans: { bucket: string; name: string; size: number; mimetype: string }[];
};

const STATUS_META: Record<QueueStatus, { label: string; tone: "correct" | "consolidating" | "wrong" }> = {
  pending: { label: "Chờ tải", tone: "consolidating" },
  uploading: { label: "Đang tải…", tone: "consolidating" },
  done: { label: "Xong", tone: "correct" },
  duplicate: { label: "Trùng tên", tone: "wrong" },
  error: { label: "Lỗi", tone: "wrong" },
  cancelled: { label: "Đã hủy", tone: "consolidating" },
};

function detectBucket(fileName: string): "lesson-audio" | "lesson-media" {
  return /\.(mp3|wav)$/i.test(fileName) ? "lesson-audio" : "lesson-media";
}

export function BatchAssetManager({ initialAssets }: { initialAssets: CmsAsset[] }) {
  const tr = useI18n();
  const [assets, setAssets] = useState<CmsAsset[]>(initialAssets);
  const [queue, setQueue] = useState<QueueEntry[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [matchData, setMatchData] = useState<MatchPayload>({ matches: [], suggestions: [], orphans: [] });
  const [selectedLinks, setSelectedLinks] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [linkErrors, setLinkErrors] = useState<{ asset_name?: string; reason_vi: string }[]>([]);
  const [matching, setMatching] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadMatches = useCallback(async () => {
    setMatching(true);
    try {
      const res = await fetch("/api/v1/admin/assets/match", { cache: "no-store" });
      if (!res.ok) return setError("Chưa đối chiếu được tài nguyên với Kho học liệu.");
      const json = (await res.json()) as MatchPayload;
      setMatchData({
        matches: json.matches ?? [],
        suggestions: json.suggestions ?? [],
        orphans: json.orphans ?? [],
      });
    } catch {
      setError("Lỗi kết nối mạng.");
    } finally {
      setMatching(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/v1/admin/assets/match", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: MatchPayload | null) => {
        if (!cancelled && !json) setError("Chưa đối chiếu được tài nguyên với Kho học liệu.");
        if (!cancelled && json) {
          setMatchData({
            matches: json.matches ?? [],
            suggestions: json.suggestions ?? [],
            orphans: json.orphans ?? [],
          });
        }
      })
      .catch(() => { if (!cancelled) setError("Lỗi kết nối mạng."); });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      for (const q of queue) URL.revokeObjectURL(q.previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function enqueueFiles(files: FileList | File[]) {
    const arr = Array.from(files);
    if (arr.length === 0) return;
    const entries: QueueEntry[] = arr.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      file,
      bucket: detectBucket(file.name),
      previewUrl: URL.createObjectURL(file),
      status: "pending",
      message: "",
    }));
    setQueue((prev) => [...prev, ...entries]);
    setNotice("");
    setError("");
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    enqueueFiles(e.dataTransfer.files);
  }

  async function uploadSingle(entry: QueueEntry): Promise<boolean> {
    const sizeError = fileSizeError(entry.file.size, entry.bucket === "lesson-audio" ? uploadMB.audio : uploadMB.image);
    if (sizeError) {
      setQueue(prev => prev.map(q => q.id === entry.id ? { ...q, status: "error", message: sizeError } : q));
      return false;
    }
    setQueue((prev) =>
      prev.map((q) => (q.id === entry.id ? { ...q, status: "uploading", message: "" } : q)),
    );
    try {
      const form = new FormData();
      form.append("bucket", entry.bucket);
      form.append("file", entry.file);
      const res = await fetch("/api/v1/admin/assets", { method: "POST", body: form });
      const json = (await res.json().catch(() => ({}))) as CmsAsset & { message_vi?: string };
      if (res.status === 409) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === entry.id
              ? { ...q, status: "duplicate", message: json.message_vi || "Tệp đã tồn tại, không ghi đè." }
              : q,
          ),
        );
        return false;
      }
      if (!res.ok) {
        setQueue((prev) =>
          prev.map((q) =>
            q.id === entry.id
              ? { ...q, status: "error", message: json.message_vi || "Tải tệp thất bại." }
              : q,
          ),
        );
        return false;
      }
      setAssets((prev) => [json, ...prev.filter((a) => !(a.bucket === json.bucket && a.name === json.name))]);
      setQueue((prev) =>
        prev.map((q) => (q.id === entry.id ? { ...q, status: "done", message: "Đã tải lên kho Storage." } : q)),
      );
      return true;
    } catch {
      setQueue((prev) =>
        prev.map((q) => (q.id === entry.id ? { ...q, status: "error", message: "Lỗi kết nối mạng." } : q)),
      );
      return false;
    }
  }

  async function runQueue() {
    if (uploading) return;
    setUploading(true);
    setNotice("");
    const targets = queue.filter((q) => q.status === "pending" || q.status === "error");
    let ok = 0;
    for (const item of targets) {
      const success = await uploadSingle(item);
      if (success) ok++;
    }
    setUploading(false);
    if (ok > 0) {
      await loadMatches();
      setNotice(tr("Đã tải lên {0}/{1} tệp và đối chiếu với Kho học liệu.", ok, targets.length));
    }
  }

  function cancelItem(id: string) {
    setQueue((prev) =>
      prev.map((q) => (q.id === id && q.status === "pending" ? { ...q, status: "cancelled" } : q)),
    );
  }

  function toggleSuggestion(s: MatchRow) {
    const key = `${s.item_id}:${s.bucket}:${s.asset_name}`;
    setSelectedLinks((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function confirmLinks() {
    const suggestions = matchData.suggestions ?? [];
    const links = suggestions
      .filter((s) => selectedLinks.has(`${s.item_id}:${s.bucket}:${s.asset_name}`))
      .map((s) => ({ item_id: s.item_id, bucket: s.bucket, asset_name: s.asset_name }));
    if (links.length === 0) return;
    setError("");
    setLinkErrors([]);
    const res = await fetch("/api/v1/admin/assets/link", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ links }),
    }).catch(() => null);
    if (!res) return setError("Lỗi kết nối mạng.");
    const json = (await res.json().catch(() => ({}))) as { linked?: number; errors?: { reason_vi: string }[]; message_vi?: string };
    if (!res.ok) {
      setError(json.message_vi || "Không gắn được tài nguyên.");
      return;
    }
    setLinkErrors(json.errors ?? []);
    setSelectedLinks(new Set());
    setNotice(tr("Đã gắn {0} tài nguyên vào học liệu bản nháp.", json.linked ?? 0));
    await loadMatches();
  }

  const pendingCount = queue.filter((q) => q.status === "pending" || q.status === "error").length;

  return (
    <div className="grid gap-6">
      {notice && (
        <p role="status" className="rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {tr(notice)}
        </p>
      )}
      {linkErrors.length > 0 && (
        <div role="alert" className="text-sm text-accent wrap-anywhere">
          <strong>{tr("Lỗi khi gắn tài nguyên")}</strong>
          <ul>{linkErrors.map((item, index) => (
            <li key={index}>{item.asset_name && <bdi>{item.asset_name} · </bdi>}{diagnosticError(tr, item.reason_vi)}</li>
          ))}</ul>
        </div>
      )}
      {error && (
        <div role="alert" className="danger-zone flex items-center gap-2 p-3.5 text-sm text-accent">
          <AlertTriangle size={16} />
          {diagnosticError(tr, error)}
        </div>
      )}

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2>{tr("Tải lên hàng loạt âm thanh & hình ảnh")}</h2>
            <p className="mt-1 text-sm text-muted">
              {tr("Đặt tên tệp theo mã học liệu (vd:")} <code>VOC-N5-001.mp3</code>{tr(") để hệ thống gợi ý gắn tự động. Không tự ghi đè tệp đã có.")}
            </p>
          </div>
          {pendingCount > 0 && (
            <Button type="button" disabled={uploading} onClick={() => void runQueue()}>
              <Upload size={16} /> {uploading ? tr("Đang tải…") : tr("Tải lên ({0} tệp)", pendingCount)}
            </Button>
          )}
        </div>

        <div
          className="wizard-dropzone"
          data-drag={dragOver ? "true" : "false"}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
        >
          <Upload size={26} className="text-accent" />
          <p className="font-semibold">{tr("Kéo thả nhiều tệp MP3/WAV/PNG/JPEG/WebP hoặc nhấn để chọn")}</p>
          <p className="text-xs text-muted">{tr("Âm thanh tối đa")} {uploadMB.audio} {tr("MB · Hình ảnh tối đa")} {uploadMB.image} {tr("MB · Kiểm tra định dạng từng tệp")}</p>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept=".mp3,.wav,.png,.webp,.jpg,.jpeg"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files) enqueueFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        {queue.length > 0 && (
          <div className="grid gap-2.5">
            {queue.map((q) => {
              const meta = STATUS_META[q.status];
              return (
                <div key={q.id} className="asset-queue-item">
                  <div className="text-accent">
                    {q.bucket === "lesson-audio" ? <FileAudio size={20} /> : <ImageIcon size={20} />}
                  </div>
                  <div className="min-w-0 grid gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="truncate text-sm">{q.file.name}</strong>
                      <span className="text-xs text-muted tabular">
                        {q.bucket} · {formatAssetSize(q.file.size)}
                      </span>
                      <span className="status-badge" data-tone={meta.tone}>{tr(meta.label)}</span>
                    </div>
                    {q.message && <p className="text-xs text-muted">{diagnosticError(tr, q.message)}</p>}
                    {q.bucket === "lesson-audio" ? (
                      <audio controls preload="none" src={q.previewUrl} className="h-8 max-w-xs" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={q.previewUrl} alt={q.file.name} className="h-14 w-auto rounded border border-line object-cover" />
                    )}
                  </div>
                  <div className="flex gap-1">
                    {q.status === "error" && (
                      <Button type="button" variant="outline" size="small" onClick={() => void uploadSingle(q)}>
                        <RotateCcw size={14} /> {tr("Thử lại")}
                      </Button>
                    )}
                    {q.status === "pending" && (
                      <Button type="button" variant="ghost" size="icon" aria-label={tr("Hủy {0}", q.file.name)} onClick={() => cancelItem(q.id)}>
                        <X size={16} />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="surface grid gap-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2>{tr("Đối chiếu & gắn tệp với Kho học liệu")}</h2>
            <p className="mt-1 text-sm text-muted">
              {tr("Xác nhận trước khi gắn tệp vào các mục bản nháp khớp tên mã. Không tự sửa mục đã xuất bản.")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="ghost" size="small" disabled={matching} onClick={() => void loadMatches()}>
              <RefreshCw size={15} /> {matching ? tr("Đang quét…") : tr("Quét lại")}
            </Button>
            {selectedLinks.size > 0 && (
              <Button type="button" size="small" onClick={() => void confirmLinks()}>
                <Link2 size={15} /> {tr("Gắn đã chọn (")}{selectedLinks.size})
              </Button>
            )}
          </div>
        </div>

        {(matchData.suggestions?.length ?? 0) > 0 && (
          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">{tr("Gợi ý khớp theo mã học liệu")}</h3>
            {matchData.suggestions!.map((s) => {
              const key = `${s.item_id}:${s.bucket}:${s.asset_name}`;
              return (
                <label key={key} className="lib-picker-row" data-checked={selectedLinks.has(key) ? "true" : "false"}>
                  <input
                    type="checkbox"
                    checked={selectedLinks.has(key)}
                    onChange={() => toggleSuggestion(s)}
                  />
                  <span className="min-w-0 text-sm">
                    <strong>{s.asset_name}</strong> → {tr(ENTITY_LABELS_VI[s.item_type])} <strong>{s.code}</strong>{" "}
                    <span lang="ja" className="text-muted">({s.primary_text})</span>
                  </span>
                </label>
              );
            })}
          </div>
        )}

        <div className="grid gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold">
            <CheckCircle2 size={15} className="text-success" />
            {tr("Đã khớp hợp lệ (")}{matchData.matches.length})
          </h3>
          {matchData.matches.length === 0 ? (
            <p className="text-sm text-muted">{tr("Chưa có tệp nào khớp với học liệu trong Kho.")}</p>
          ) : (
            <ul className="divide-y rounded-xl border border-line text-sm">
              {matchData.matches.slice(0, 40).map((m, idx) => (
                <li key={idx} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                  <span><strong>{m.asset_name}</strong> ({m.bucket})</span>
                  <span className="text-muted">{m.code} · <span lang="ja">{m.primary_text}</span></span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-2">
          <h3 className="text-sm font-semibold">{tr("Tệp chưa gắn vào mục nào (")}{matchData.orphans.length})</h3>
          {matchData.orphans.length === 0 ? (
            <p className="text-sm text-muted">{tr("Tất cả tệp trên Storage đều đang được tham chiếu.")}</p>
          ) : (
            <ul className="divide-y rounded-xl border border-line text-xs">
              {matchData.orphans.slice(0, 50).map((o) => (
                <li key={`${o.bucket}/${o.name}`} className="flex flex-wrap justify-between gap-2 px-3 py-2 tabular">
                  <span className="font-medium">{o.bucket}/{o.name}</span>
                  <span className="text-muted">{formatAssetSize(o.size)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="surface grid gap-3 p-5 sm:p-6">
        <h2>{tr("Toàn bộ tệp trên Storage (")}{assets.length})</h2>
        {assets.length === 0 ? (
          <p className="text-sm text-muted">{tr("Kho Storage hiện đang trống.")}</p>
        ) : (
          <div className="lib-table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th>{tr("Tên tệp")}</th>
                  <th>Kho</th>
                  <th>{tr("Định dạng")}</th>
                  <th>{tr("Dung lượng")}</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((a) => (
                  <tr key={`${a.bucket}/${a.name}`}>
                    <td className="font-medium">{a.name}</td>
                    <td className="text-muted">{a.bucket}</td>
                    <td className="text-xs text-muted">{a.mimetype}</td>
                    <td className="tabular text-xs">{formatAssetSize(a.size)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
