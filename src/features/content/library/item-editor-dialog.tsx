"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useState, type FormEvent } from "react";
import { AlertTriangle, Save } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  ENTITY_LABELS_VI,
  JLPT_GROUPS,
  JLPT_LEVELS,
  PART_OF_SPEECH_OPTIONS,
  type ContentItem,
  type JlptLevel,
  type LibraryEntityType,
} from "../shared/types";

type DraftFields = {
  code: string;
  secondary_code: string;
  level: JlptLevel;
  topic: string;
  subtype: string;
  primary_text: string;
  reading_text: string;
  meaning_vi: string;
  audio_asset_id: string;
  image_asset_id: string;
  source: string;
  reason: string;
  // entity-specific
  example_ja: string;
  example_vi: string;
  note_vi: string;
  on_readings: string;
  kun_readings: string;
  strokes: string;
  radical: string;
  formula: string;
  context_vi: string;
  usage_vi: string;
  skill: string;
  jlpt_group: string;
  choice_a: string;
  choice_b: string;
  choice_c: string;
  choice_d: string;
  correct_option_id: string;
  explanation_vi: string;
  speaker_vi: string;
  sort_order: string;
  related_vocab: string;
};

function toDraftFields(type: LibraryEntityType, item: ContentItem | null): DraftFields {
  const d = item?.data ?? {};
  const choices = (d.choices as Record<string, string> | undefined) ?? {};
  return {
    code: item?.code ?? "",
    secondary_code: item?.secondary_code ?? "",
    level: (item?.level as JlptLevel) ?? "N5",
    topic: item?.topic ?? (type === "grammar" ? "Ngữ pháp" : "Giao tiếp"),
    subtype: item?.subtype ?? (type === "vocabulary" ? "noun" : type === "question" ? "single_choice" : ""),
    primary_text: item?.primary_text ?? "",
    reading_text: item?.reading_text ?? "",
    meaning_vi: item?.meaning_vi ?? "",
    audio_asset_id: item?.audio_asset_id ?? "",
    image_asset_id: item?.image_asset_id ?? "",
    source: item?.source ?? "Tự biên soạn cho Hanami",
    reason: "",
    example_ja: String(d.example_ja ?? d.example_word ?? ""),
    example_vi: String(d.example_vi ?? d.example_meaning_vi ?? ""),
    note_vi: String(d.note_vi ?? d.mnemonic_vi ?? ""),
    on_readings: Array.isArray(d.on_readings) ? d.on_readings.join(" | ") : String(d.on_readings ?? ""),
    kun_readings: Array.isArray(d.kun_readings) ? d.kun_readings.join(" | ") : String(d.kun_readings ?? ""),
    strokes: d.strokes ? String(d.strokes) : "",
    radical: String(d.radical ?? ""),
    formula: String(d.formula ?? ""),
    context_vi: String(d.context_vi ?? ""),
    usage_vi: String(d.usage_vi ?? ""),
    skill: String(d.skill ?? "vocab"),
    jlpt_group: String(d.jlpt_group ?? "vocab"),
    choice_a: String(choices.A ?? ""),
    choice_b: String(choices.B ?? ""),
    choice_c: String(choices.C ?? ""),
    choice_d: String(choices.D ?? ""),
    correct_option_id: String(d.correct_option_id ?? "A"),
    explanation_vi: String(d.explanation_vi ?? item?.meaning_vi ?? ""),
    speaker_vi: String(d.speaker_vi ?? ""),
    sort_order: d.sort_order ? String(d.sort_order) : "1",
    related_vocab: Array.isArray(d.related_vocab) ? d.related_vocab.join(" | ") : String(d.related_vocab ?? ""),
  };
}

function buildPayload(type: LibraryEntityType, f: DraftFields, item: ContentItem | null) {
  let data: Record<string, unknown> = {};
  if (type === "vocabulary") {
    data = {
      ...(item?.data.placements ? { placements: item.data.placements } : {}),
      part_of_speech: f.subtype || "noun",
      example_ja: f.example_ja.trim(),
      example_vi: f.example_vi.trim(),
      note_vi: f.note_vi.trim(),
    };
  } else if (type === "kanji") {
    data = {
      han_viet: f.subtype.trim(),
      on_readings: f.on_readings.split("|").map((s) => s.trim()).filter(Boolean),
      kun_readings: f.kun_readings.split("|").map((s) => s.trim()).filter(Boolean),
      strokes: f.strokes.trim() ? Number(f.strokes) : null,
      radical: f.radical.trim(),
      example_word: f.example_ja.trim(),
      example_meaning_vi: f.example_vi.trim(),
      mnemonic_vi: f.note_vi.trim(),
    };
  } else if (type === "grammar") {
    data = {
      formula: f.formula.trim(),
      context_vi: f.context_vi.trim(),
      usage_vi: f.usage_vi.trim(),
      note_vi: f.note_vi.trim(),
      example_ja: f.example_ja.trim(),
      example_vi: f.example_vi.trim(),
    };
  } else if (type === "question") {
    const choices: Record<string, string> = {};
    if (f.choice_a.trim()) choices.A = f.choice_a.trim();
    if (f.choice_b.trim()) choices.B = f.choice_b.trim();
    if (f.choice_c.trim()) choices.C = f.choice_c.trim();
    if (f.choice_d.trim()) choices.D = f.choice_d.trim();
    data = {
      question_type: f.subtype || "single_choice",
      skill: f.skill || "vocab",
      jlpt_group: f.jlpt_group || "vocab",
      choices,
      correct_option_id: f.correct_option_id || "A",
      explanation_vi: f.explanation_vi.trim() || f.meaning_vi.trim(),
    };
  } else {
    data = {
      speaker_vi: f.speaker_vi.trim(),
      sort_order: Math.max(1, Number(f.sort_order) || 1),
      related_vocab: f.related_vocab.split("|").map((s) => s.trim()).filter(Boolean),
    };
  }

  return {
    ...(item ? { id: item.id, expected_version: item.version } : {}),
    item_type: type,
    code: f.code.trim(),
    secondary_code: f.secondary_code.trim() || null,
    level: f.level,
    topic: f.topic.trim() || "Giao tiếp",
    subtype: f.subtype.trim() || null,
    primary_text: f.primary_text.trim(),
    reading_text: f.reading_text.trim() || null,
    meaning_vi: type === "question" ? f.explanation_vi.trim() || f.meaning_vi.trim() : f.meaning_vi.trim(),
    audio_asset_id: f.audio_asset_id.trim() || null,
    image_asset_id: f.image_asset_id.trim() || null,
    source: f.source.trim() || "Tự biên soạn cho Hanami",
    reason: f.reason.trim() || undefined,
    data,
  };
}

export function ItemEditorDialog({
  open,
  type,
  item,
  onClose,
  onSaved,
}: {
  open: boolean;
  type: LibraryEntityType;
  item: ContentItem | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const tr = useI18n();
  const [f, setF] = useState<DraftFields>(() => toDraftFields(type, item));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflictVersion, setConflictVersion] = useState<number | null>(null);

  function set<K extends keyof DraftFields>(key: K, val: DraftFields[K]) {
    setF((prev) => ({ ...prev, [key]: val }));
    setError("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setConflictVersion(null);
    try {
      const payload = buildPayload(type, f, item);
      const url = item ? `/api/v1/admin/content/${item.id}` : "/api/v1/admin/content";
      const res = await fetch(url, {
        method: item ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json().catch(() => ({}))) as {
        conflict?: boolean;
        current_version?: number;
        message_vi?: string;
        code?: string;
      };
      if (res.status === 409 && json.conflict) {
        setConflictVersion(json.current_version ?? null);
        setError(
          tr("Bản ghi đã được cập nhật ở phiên khác (phiên bản hiện tại: {0}). Dữ liệu bạn đang gõ vẫn được giữ nguyên; hãy tải lại để đối chiếu.", json.current_version ?? "?"),
        );
        return;
      }
      if (!res.ok) {
        setError(json.message_vi || "Chưa lưu được học liệu. Kiểm tra các trường bắt buộc.");
        return;
      }
      onSaved(item ? tr("Đã lưu {0} (phiên bản mới).", f.code) : tr("Đã tạo bản nháp {0}.", json.code ?? f.code));
    } catch {
      setError("Lỗi kết nối mạng khi lưu học liệu. Thử lại.");
    } finally {
      setBusy(false);
    }
  }

  const label = ENTITY_LABELS_VI[type];
  const isPublished = item?.status === "published";

  return (
    <Dialog
      open={open}
      size="wide"
      title={item ? tr("Chỉnh sửa {0}: {1}", label, item.code) : tr("Tạo {0} mới (bản nháp)", label)}
      description={tr("Nội dung mới và bản sửa luôn giữ trạng thái bản nháp, chờ xác nhận quyền sử dụng. Mục đã xuất bản không được sửa trực tiếp.")}
      onClose={onClose}
    >
      <form onSubmit={(e) => void handleSubmit(e)} className="grid gap-4">
        {error && (
          <div role="alert" className="danger-zone flex items-start gap-2 p-3 text-sm text-accent">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>
              {diagnosticError(tr, error)}
              {conflictVersion !== null && (
                <span className="mt-1 block text-xs text-muted">
                  {tr("Phiên bản mới nhất trên máy chủ: v")}{conflictVersion}.
                </span>
              )}
            </span>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">
            {tr("Mã ổn định *")}
            <input
              className="ops-input"
              required
              readOnly={Boolean(item)}
              value={f.code}
              onChange={(e) => set("code", e.target.value)}
              placeholder={type === "vocabulary" ? "VOC-N5-001" : "CODE-001"}
            />
          </label>
          <label className="text-sm font-medium">
            {tr("Cấp độ JLPT *")}
            <select
              className="ops-input"
              value={f.level}
              onChange={(e) => set("level", e.target.value as JlptLevel)}
            >
              {JLPT_LEVELS.map((lv) => (
                <option key={lv} value={lv}>{lv}</option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium">
            {tr("Chủ đề")}
            <input
              className="ops-input"
              value={f.topic}
              onChange={(e) => set("topic", e.target.value)}
            />
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">
            {type === "vocabulary"
              ? tr("Từ vựng tiếng Nhật *")
              : type === "kanji"
                ? tr("Chữ Kanji *")
                : type === "grammar"
                  ? tr("Mẫu ngữ pháp *")
                  : type === "question"
                    ? tr("Đề bài tiếng Việt *")
                    : tr("Câu hội thoại tiếng Nhật *")}
            <input
              className="ops-input"
              required
              lang={type === "question" ? "vi" : "ja"}
              value={f.primary_text}
              onChange={(e) => set("primary_text", e.target.value)}
            />
          </label>
          <label className="text-sm font-medium">
            {type === "vocabulary"
              ? tr("Cách đọc (kana) *")
              : type === "question"
                ? tr("Ngữ liệu tiếng Nhật")
                : type === "kanji"
                  ? tr("Âm Hán Việt / đọc chính")
                  : tr("Cách đọc (kana)")}
            <input
              className="ops-input"
              required={type === "vocabulary"}
              lang={type === "kanji" ? "vi" : "ja"}
              value={f.reading_text}
              onChange={(e) => set("reading_text", e.target.value)}
            />
          </label>
        </div>

        {type !== "question" && (
          <label className="text-sm font-medium">
            {type === "grammar" ? tr("Giải thích nghĩa tiếng Việt *") : type === "dialogue" ? tr("Bản dịch tiếng Việt *") : tr("Nghĩa tiếng Việt *")}
            <textarea
              className="ops-input min-h-20"
              required
              value={f.meaning_vi}
              onChange={(e) => set("meaning_vi", e.target.value)}
            />
          </label>
        )}

        {type === "vocabulary" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              {tr("Loại từ")}
              <select
                className="ops-input"
                value={f.subtype || "noun"}
                onChange={(e) => set("subtype", e.target.value)}
              >
                {PART_OF_SPEECH_OPTIONS.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium">
              {tr("Mã từ gốc (tùy chọn)")}
              <input
                className="ops-input"
                value={f.secondary_code}
                onChange={(e) => set("secondary_code", e.target.value)}
              />
            </label>
            <label className="text-sm font-medium">
              {tr("Câu ví dụ (JA)")}
              <input className="ops-input" lang="ja" value={f.example_ja} onChange={(e) => set("example_ja", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Dịch câu ví dụ (VI)")}
              <input className="ops-input" value={f.example_vi} onChange={(e) => set("example_vi", e.target.value)} />
            </label>
          </div>
        )}

        {type === "kanji" && (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium">
              {tr("Âm Hán Việt")}
              <input className="ops-input" value={f.subtype} onChange={(e) => set("subtype", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Âm On (ngăn bằng |)")}
              <input className="ops-input" lang="ja" value={f.on_readings} onChange={(e) => set("on_readings", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Âm Kun (ngăn bằng |)")}
              <input className="ops-input" lang="ja" value={f.kun_readings} onChange={(e) => set("kun_readings", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Số nét")}
              <input className="ops-input" type="number" min={1} max={64} value={f.strokes} onChange={(e) => set("strokes", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Bộ thủ")}
              <input className="ops-input" lang="ja" value={f.radical} onChange={(e) => set("radical", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Từ ví dụ")}
              <input className="ops-input" lang="ja" value={f.example_ja} onChange={(e) => set("example_ja", e.target.value)} />
            </label>
          </div>
        )}

        {type === "grammar" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm font-medium">
              {tr("Công thức *")}
              <input className="ops-input" required value={f.formula} onChange={(e) => set("formula", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Ngữ cảnh sử dụng *")}
              <input className="ops-input" required value={f.context_vi} onChange={(e) => set("context_vi", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Ví dụ (JA) *")}
              <input className="ops-input" required lang="ja" value={f.example_ja} onChange={(e) => set("example_ja", e.target.value)} />
            </label>
            <label className="text-sm font-medium">
              {tr("Dịch ví dụ (VI) *")}
              <input className="ops-input" required value={f.example_vi} onChange={(e) => set("example_vi", e.target.value)} />
            </label>
            <label className="text-sm font-medium sm:col-span-2">
              {tr("Lưu ý cho người Việt")}
              <input className="ops-input" value={f.note_vi} onChange={(e) => set("note_vi", e.target.value)} />
            </label>
          </div>
        )}

        {type === "question" && (
          <div className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-medium">
                {tr("Dạng câu hỏi")}
                <select className="ops-input" value={f.subtype || "single_choice"} onChange={(e) => set("subtype", e.target.value)}>
                  <option value="single_choice">{tr("Một đáp án")}</option>
                  <option value="particle">{tr("Trợ từ")}</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                {tr("Nhóm JLPT")}
                <select className="ops-input" value={f.jlpt_group} onChange={(e) => set("jlpt_group", e.target.value)}>
                  {JLPT_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium">
                {tr("Đáp án đúng")}
                <select className="ops-input" value={f.correct_option_id} onChange={(e) => set("correct_option_id", e.target.value)}>
                  <option value="A">A</option>
                  <option value="B">B</option>
                  <option value="C">C</option>
                  <option value="D">D</option>
                </select>
              </label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                {tr("Phương án A *")}
                <input className="ops-input" required value={f.choice_a} onChange={(e) => set("choice_a", e.target.value)} />
              </label>
              <label className="text-sm font-medium">
                {tr("Phương án B *")}
                <input className="ops-input" required value={f.choice_b} onChange={(e) => set("choice_b", e.target.value)} />
              </label>
              <label className="text-sm font-medium">
                {tr("Phương án C")}
                <input className="ops-input" value={f.choice_c} onChange={(e) => set("choice_c", e.target.value)} />
              </label>
              <label className="text-sm font-medium">
                {tr("Phương án D")}
                <input className="ops-input" value={f.choice_d} onChange={(e) => set("choice_d", e.target.value)} />
              </label>
            </div>
            <label className="text-sm font-medium">
              {tr("Lời giải tiếng Việt *")}
              <textarea className="ops-input min-h-20" required value={f.explanation_vi} onChange={(e) => set("explanation_vi", e.target.value)} />
            </label>
          </div>
        )}

        {type === "dialogue" && (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-sm font-medium">
              {tr("Mã hội thoại *")}
              <input className="ops-input" required value={f.secondary_code} onChange={(e) => set("secondary_code", e.target.value)} placeholder="DLG-N5-001" />
            </label>
            <label className="text-sm font-medium">
              {tr("Vai người nói *")}
              <input className="ops-input" required value={f.speaker_vi} onChange={(e) => set("speaker_vi", e.target.value)} placeholder="Nhân viên" />
            </label>
            <label className="text-sm font-medium">
              {tr("Thứ tự câu")}
              <input className="ops-input" type="number" min={1} max={200} value={f.sort_order} onChange={(e) => set("sort_order", e.target.value)} />
            </label>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm font-medium">
            {tr("Mã tệp âm thanh")}
            <input className="ops-input" value={f.audio_asset_id} onChange={(e) => set("audio_asset_id", e.target.value)} placeholder="ten-tep.mp3" />
          </label>
          <label className="text-sm font-medium">
            {tr("Mã tệp hình ảnh")}
            <input className="ops-input" value={f.image_asset_id} onChange={(e) => set("image_asset_id", e.target.value)} placeholder="ten-anh.webp" />
          </label>
          <label className="text-sm font-medium">
            {tr("Nguồn biên soạn")}
            <input className="ops-input" value={f.source} onChange={(e) => set("source", e.target.value)} />
          </label>
        </div>

        {item && (
          <label className="text-sm font-medium">
            {tr("Ghi chú thay đổi (lưu lịch sử phiên bản)")}
            <input className="ops-input" value={f.reason} onChange={(e) => set("reason", e.target.value)} placeholder={tr("Vd: Chỉnh lại nghĩa theo ngữ cảnh N5")} />
          </label>
        )}

        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            {tr("Hủy")}
          </Button>
          <Button type="submit" disabled={busy || isPublished}>
            <Save size={16} />
            {busy ? tr("Đang lưu…") : item ? tr("Lưu thay đổi") : tr("Tạo bản nháp")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
