"use client";
import { useI18n } from "@/i18n/client";
import { diagnosticError } from "@/features/content/diagnostics";
import { useMemo, useRef, useState, type DragEvent } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { fileSizeError, importTooLarge, uploadMB } from "../../upload-limits";
import {
  DUPLICATE_STRATEGIES,
  DUPLICATE_STRATEGY_LABELS_VI,
  ENTITY_LABELS_VI,
  ENTITY_TYPES,
  type DuplicateStrategy,
  type ImportEntityType,
  type ParsedTable,
  type ValidatedImportRow,
  type ValidationIssue,
} from "../../shared/types";
import { ENTITY_FIELD_SPECS, type ColumnSuggestion } from "../mapping/aliases";
import type { CommitResult, MappingPreset, ValidationSummaryDto } from "./wizard-types";
import { importPlan } from "../duplicates/plan";
import { WizardValidationStep } from "./wizard-validation-step";

const STEP_LABELS = [
  "Chọn loại",
  "Tải tệp lên",
  "Ánh xạ cột",
  "Kiểm tra dữ liệu",
  "Xác nhận nhập",
];

const ENTITY_DESCRIPTIONS: Record<ImportEntityType, string> = {
  vocabulary: "Từ vựng, cách đọc kana, nghĩa ngữ cảnh, ví dụ và liên kết media.",
  kanji: "Chữ Hán, âm Hán Việt, âm On/Kun, số nét, bộ thủ và từ ví dụ.",
  grammar: "Mẫu ngữ pháp, công thức, hoàn cảnh dùng và ví dụ song ngữ.",
  question: "Câu hỏi một đáp án hoặc điền trợ từ kèm lời giải chi tiết.",
  dialogue: "Hội thoại theo mã đoạn, vai người nói, bản dịch tiếng Việt.",
  lesson: "Gói bài học đầy đủ (Excel 9 sheet hoặc JSON đúng schema).",
};

const EMPTY_SUMMARY: ValidationSummaryDto = {
  total: 0,
  valid: 0,
  error: 0,
  warning: 0,
  duplicate_in_file: 0,
  duplicate_in_db: 0,
  skipped: 0,
  will_create: 0,
  will_update: 0,
};

const CHUNK_SIZE = 500;

function makeIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return `imp-${crypto.randomUUID()}`;
  }
  return `imp-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export function ImportWizard({ initialType = "vocabulary" }: { initialType?: ImportEntityType }) {
  const tr = useI18n();
  const [step, setStep] = useState(1);
  const [entityType, setEntityType] = useState<ImportEntityType>(initialType);
  const [table, setTable] = useState<ParsedTable | null>(null);
  const [sheetName, setSheetName] = useState("");
  const [suggestions, setSuggestions] = useState<ColumnSuggestion[]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [defaults, setDefaults] = useState<Record<string, string>>({
    level: "N5",
    source: "Tự biên soạn cho Hanami",
  });
  const [skipExamples, setSkipExamples] = useState(true);
  const [presets, setPresets] = useState<MappingPreset[]>([]);
  const [presetName, setPresetName] = useState("");
  const [validatedRows, setValidatedRows] = useState<ValidatedImportRow[]>([]);
  const [lessonPackages, setLessonPackages] = useState<unknown[]>([]);
  const [lessonOk, setLessonOk] = useState(false);
  const [lessonIssues, setLessonIssues] = useState<ValidationIssue[]>([]);
  const [summary, setSummary] = useState<ValidationSummaryDto>(EMPTY_SUMMARY);
  const [strategy, setStrategy] = useState<DuplicateStrategy>("skip");
  const [dragOver, setDragOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | [string, number, number]>("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [commitResult, setCommitResult] = useState<CommitResult | null>(null);
  const idempotencyKeyRef = useRef<string>(makeIdempotencyKey());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeSheet = useMemo(
    () => table?.sheets.find((s) => s.name === sheetName) ?? table?.sheets[0] ?? null,
    [table, sheetName],
  );
  const fieldSpecs = ENTITY_FIELD_SPECS[entityType];
  const plan = useMemo(() => importPlan(validatedRows, strategy), [validatedRows, strategy]);
  const isLesson = entityType === "lesson";

  async function handleFileUpload(file: File) {
    if (busy) return;
    setTable(null);
    setLessonPackages([]);
    setLessonOk(false);
    setNotice("");
    setCommitResult(null);
    const sizeError = fileSizeError(file.size, uploadMB.data);
    if (sizeError) {
      setError(sizeError);
      return;
    }
    setBusy(true);
    setError("");
    idempotencyKeyRef.current = makeIdempotencyKey();
    try {
      const form = new FormData();
      form.append("entity_type", entityType);
      form.append("file", file);
      const res = await fetch("/api/v1/admin/content/import/parse", {
        method: "POST",
        body: form,
      });
      const json = (await res.json().catch(() => ({}))) as {
        table?: ParsedTable;
        default_sheet?: string;
        suggestions?: ColumnSuggestion[];
        presets?: MappingPreset[];
        message_vi?: string;
      };
      if (!res.ok || !json.table) {
        setError(json.message_vi || (res.status === 413 ? importTooLarge : "Không đọc được tệp đã chọn."));
        return;
      }
      setTable(json.table);
      setSheetName(json.default_sheet || json.table.sheets[0]?.name || "");
      setSuggestions(json.suggestions ?? []);
      setPresets(json.presets ?? []);
      const nextMap: Record<string, string> = {};
      for (const s of json.suggestions ?? []) {
        if (s.field) nextMap[s.header] = s.field;
      }
      setMapping(nextMap);
      if (json.table.lesson_packages) {
        setLessonPackages(json.table.lesson_packages);
      }
      setStep(isLesson ? 2 : 3);
      if (isLesson) {
        await runValidation(json.table, json.default_sheet || "", nextMap);
      }
    } catch {
      setError("Lỗi mạng khi tải tệp lên máy chủ.");
    } finally {
      setBusy(false);
    }
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFileUpload(file);
  }

  function handleSheetChange(nextName: string) {
    setSheetName(nextName);
    const target = table?.sheets.find((s) => s.name === nextName);
    if (!target) return;
    // Tự xóa mapping cũ không còn khớp header
    const nextMap: Record<string, string> = {};
    for (const h of target.headers) {
      if (mapping[h]) nextMap[h] = mapping[h];
    }
    setMapping(nextMap);
  }

  async function savePreset() {
    if (!presetName.trim()) return;
    setNotice("");
    const res = await fetch("/api/v1/admin/content/import/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: presetName.trim(),
        entity_type: entityType,
        mapping,
        defaults,
      }),
    });
    const json = (await res.json().catch(() => ({}))) as { preset?: MappingPreset; message_vi?: string };
    if (!res.ok || !json.preset) {
      setError(json.message_vi || "Chưa lưu được cấu hình ánh xạ.");
      return;
    }
    setPresets((prev) => [json.preset!, ...prev.filter((p) => p.id !== json.preset!.id)]);
    setPresetName("");
    setNotice(tr("Đã lưu cấu hình ánh xạ \"{0}\".", json.preset.name));
  }

  function applyPreset(preset: MappingPreset) {
    const next: Record<string, string> = {};
    for (const h of activeSheet?.headers ?? []) {
      if (preset.mapping[h]) next[h] = preset.mapping[h];
    }
    setMapping(next);
    setDefaults((prev) => ({ ...prev, ...preset.defaults }));
    setNotice(tr("Đã nạp cấu hình ánh xạ \"{0}\".", preset.name));
  }

  async function runValidation(
    overrideTable?: ParsedTable,
    overrideSheet?: string,
    overrideMapping?: Record<string, string>,
  ) {
    const tbl = overrideTable ?? table;
    if (!tbl) return;
    const sName = overrideSheet ?? sheetName;
    const sheet = tbl.sheets.find((s) => s.name === sName) ?? tbl.sheets[0];
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/content/import/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity_type: entityType,
          sheet_name: sheet?.name,
          mapping: overrideMapping ?? mapping,
          defaults,
          skip_examples: skipExamples,
          rows: isLesson ? [] : (sheet?.rows ?? []),
          lesson_packages: isLesson ? (tbl.lesson_packages ?? []) : undefined,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        rows?: ValidatedImportRow[];
        summary?: ValidationSummaryDto;
        lesson_ok?: boolean;
        lessons?: unknown[];
        issues?: ValidationIssue[];
        message_vi?: string;
      };
      if (!res.ok) {
        setError(json.message_vi || (res.status === 413 ? importTooLarge : "Không kiểm tra được dữ liệu."));
        return;
      }
      setSummary(json.summary ?? EMPTY_SUMMARY);
      if (isLesson) {
        setLessonOk(Boolean(json.lesson_ok));
        setLessonPackages(json.lessons ?? tbl.lesson_packages ?? []);
        setLessonIssues(json.issues ?? []);
      } else {
        setValidatedRows(json.rows ?? []);
      }
      setStep(4);
    } catch {
      setError("Lỗi mạng khi kiểm tra dữ liệu.");
    } finally {
      setBusy(false);
    }
  }

  function handleEditRow(rowNumber: number, updates: Record<string, string>) {
    if (!table) return;
    const targetSheet = activeSheet?.name;
    const nextTable: ParsedTable = {
      ...table,
      sheets: table.sheets.map((s) => {
        if (s.name !== (targetSheet ?? s.name)) return s;
        return {
          ...s,
          rows: s.rows.map((r) =>
            r.row_number === rowNumber ? { ...r, cells: { ...r.cells, ...updates } } : r,
          ),
        };
      }),
    };
    setTable(nextTable);
    void runValidation(nextTable, targetSheet);
  }

  async function handleCommit() {
    if (busy || !table || (!isLesson && plan.conflict)) return;
    setBusy(true);
    setError("");
    const started = performance.now();
    try {
      if (isLesson) {
        setProgress({ done: 0, total: lessonPackages.length });
        const res = await fetch("/api/v1/admin/content/import/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entity_type: "lesson",
            idempotency_key: idempotencyKeyRef.current,
            source_format: table.format,
            file_name: table.file_name,
            lessons: lessonPackages,
            duration_ms: Math.round(performance.now() - started),
          }),
        });
        const json = (await res.json().catch(() => ({}))) as CommitResult & { message_vi?: string };
        if (!res.ok) {
          setError(json.message_vi || (res.status === 413 ? importTooLarge : "Không nhập được gói bài học."));
          return;
        }
        setProgress({ done: lessonPackages.length, total: lessonPackages.length });
        setCommitResult(json);
        return;
      }

      const committable = validatedRows
        .filter((r) => r.normalized && r.status !== "error" && r.status !== "skipped")
        .map((r) => r.normalized!);
      if (committable.length === 0) {
        setError("Không có dòng hợp lệ nào để nhập.");
        return;
      }
      setProgress({ done: 0, total: committable.length });
      let batchId: string | undefined;
      let latest: CommitResult | null = null;
      const totalChunks = Math.ceil(committable.length / CHUNK_SIZE);

      for (let i = 0; i < totalChunks; i++) {
        const chunk = committable.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
        const res = await fetch("/api/v1/admin/content/import/commit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            entity_type: entityType,
            idempotency_key: idempotencyKeyRef.current,
            batch_id: batchId,
            chunk_index: i,
            is_final_chunk: i === totalChunks - 1,
            source_format: table.format,
            file_name: table.file_name,
            sheet_name: activeSheet?.name,
            duplicate_strategy: strategy,
            total_rows: committable.length,
            duration_ms: Math.round(performance.now() - started),
            mapping_snapshot: mapping,
            rows: chunk,
          }),
        });
        const json = (await res.json().catch(() => ({}))) as CommitResult & { message_vi?: string };
        if (!res.ok) {
          setError(json.message_vi || (res.status === 413 ? importTooLarge :
            ["Lỗi ở lô {0}/{1}. Nhấn Xác nhận nhập để thử lại an toàn.", i + 1, totalChunks]));
          return;
        }
        batchId = json.batch_id;
        latest = json;
        setProgress({ done: Math.min(committable.length, (i + 1) * CHUNK_SIZE), total: committable.length });
      }
      if (latest) setCommitResult(latest);
    } catch {
      setError("Mất kết nối mạng khi lưu dữ liệu. Nhấn Xác nhận nhập để gửi lại (chống ghi trùng tự động).");
    } finally {
      setBusy(false);
    }
  }

  function resetWizard() {
    setStep(1);
    setStrategy("skip");
    setTable(null);
    setSheetName("");
    setMapping({});
    setValidatedRows([]);
    setLessonPackages([]);
    setLessonIssues([]);
    setSummary(EMPTY_SUMMARY);
    setCommitResult(null);
    setProgress({ done: 0, total: 0 });
    setError("");
    setNotice("");
    idempotencyKeyRef.current = makeIdempotencyKey();
  }

  const missingRequired = useMemo(() => {
    const mappedFields = new Set(Object.values(mapping).filter(Boolean));
    for (const [k, v] of Object.entries(defaults)) {
      if (v.trim()) mappedFields.add(k);
    }
    return fieldSpecs.filter((f) => {
      if (!f.required) return false;
      if (entityType === "vocabulary" && f.key === "sense_id" && mappedFields.has("word_code")) {
        return false;
      }
      return !mappedFields.has(f.key);
    });
  }, [mapping, defaults, fieldSpecs, entityType]);

  const previewRows = activeSheet?.rows.slice(0, 10) ?? [];

  return (
    <div className="grid gap-6">
      <ol className="wizard-steps" aria-label={tr("Các bước nhập hàng loạt")}>
        {STEP_LABELS.map((label, idx) => {
          const num = idx + 1;
          const state = step === num ? "active" : step > num ? "done" : "pending";
          return (
            <li key={label} className="wizard-step" data-state={state} aria-current={state === "active" ? "step" : undefined}>
              <span className="wizard-step-num tabular">{state === "done" ? "✓" : num}</span>
              <span>{tr(label)}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div role="alert" className="danger-zone flex items-start gap-2 p-4 text-sm text-accent">
          <AlertTriangle size={17} className="mt-0.5 shrink-0" />
          <span>{Array.isArray(error) ? tr(...error) : diagnosticError(tr, error)}</span>
        </div>
      )}
      {notice && (
        <p role="status" className="rounded-xl bg-sky p-3.5 text-sm font-semibold text-ink-blue">
          {tr(notice)}
        </p>
      )}

      {/* STEP 1: Choose entity type */}
      {step === 1 && (
        <section className="surface grid gap-5 p-5 sm:p-6">
          <div>
            <h2>{tr("Chọn loại học liệu cần nhập")}</h2>
            <p className="mt-1 text-sm text-muted">
              {tr("Mọi học liệu nhập vào đều tạo ở trạng thái bản nháp (draft) và chờ kiểm duyệt quyền sử dụng.")}
            </p>
          </div>
          <div className="wizard-entity-grid">
            {ENTITY_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                className="wizard-entity-card"
                aria-pressed={entityType === t}
                onClick={() => setEntityType(t)}
              >
                <strong className="text-base">{tr(ENTITY_LABELS_VI[t])}</strong>
                <span className="text-xs leading-5 text-muted">{tr(ENTITY_DESCRIPTIONS[t])}</span>
              </button>
            ))}
          </div>
          <div className="flex justify-end">
            <Button type="button" onClick={() => setStep(2)}>
              {tr("Tiếp tục tải tệp")} <ArrowRight size={16} />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 2: Upload & Templates */}
      {step === 2 && (
        <section className="surface grid gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2>{tr("Tải tệp dữ liệu:")} {tr(ENTITY_LABELS_VI[entityType])}</h2>
              <p className="mt-1 text-sm text-muted">
                {tr("Tối đa")} {uploadMB.data} {tr("MB mỗi tệp.")}{" "}
                {isLesson ? tr("Dùng Excel nhiều sheet hoặc JSON để giữ đủ các phần của bài học.") : tr("Hỗ trợ .xlsx (tối đa 12 sheet), .csv/.tsv (UTF-8 BOM) và .json. Không hỗ trợ macro (.xlsm).")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(isLesson ? ["xlsx", "json"] : ["xlsx", "csv", "json"]).map((fmt) => (
                <a
                  key={fmt}
                  href={`/api/v1/admin/content/templates/${entityType}?format=${fmt}`}
                  className={buttonVariants({ variant: "outline", size: "small" })}
                >
                  <Download size={14} /> {tr("Mẫu .")}{fmt}
                </a>
              ))}
            </div>
          </div>

          <div
            className="wizard-dropzone"
            data-drag={dragOver ? "true" : "false"}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
          >
            <Upload size={28} className="text-accent" />
            <p className="font-semibold">
              {busy ? tr("Đang đọc và kiểm tra chữ ký tệp…") : tr("Kéo thả tệp vào đây hoặc nhấn để chọn tệp")}
            </p>
            <p className="text-xs text-muted">
              {tr("Mã ổn định được giữ nguyên số 0 ở đầu. Không chạy công thức Excel.")}
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept={isLesson ? ".xlsx,.json" : ".xlsx,.csv,.tsv,.json"}
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleFileUpload(file);
                e.target.value = "";
              }}
            />
          </div>

          {table && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-soft p-4 text-sm">
              <span className="flex items-center gap-2 font-semibold">
                <FileSpreadsheet size={18} className="text-accent" />
                {table.file_name} ({table.sheets.length} sheet · {activeSheet?.total_rows ?? 0} {tr("dòng)")}
              </span>
              {activeSheet && activeSheet.formula_cells > 0 && (
                <span className="status-badge" data-tone="consolidating">
                  {tr("Phát hiện")} {activeSheet.formula_cells} {tr("ô công thức (không thực thi)")}
                </span>
              )}
            </div>
          )}

          <div className="flex justify-between">
            <Button type="button" variant="outline" onClick={() => setStep(1)}>
              <ArrowLeft size={16} /> {tr("Đổi loại")}
            </Button>
            {table && (
              <Button type="button" onClick={() => (isLesson ? void runValidation() : setStep(3))}>
                {isLesson ? tr("Kiểm tra gói bài học") : tr("Tiếp tục ánh xạ cột")} <ArrowRight size={16} />
              </Button>
            )}
          </div>
        </section>
      )}

      {/* STEP 3: Column Mapping */}
      {step === 3 && activeSheet && (
        <section className="surface grid gap-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2>{tr("Ánh xạ cột dữ liệu")}</h2>
              <p className="mt-1 text-sm text-muted">
                {tr("Tệp")} <strong>{table?.file_name}</strong> · {activeSheet.total_rows} {tr("dòng dữ liệu. Cột độ tin cậy thấp để trống để bạn tự chọn.")}
              </p>
            </div>
            {table && table.sheets.length > 1 && (
              <label className="setup-field">
                <span>{tr("Chọn sheet")}</span>
                <select value={sheetName} onChange={(e) => handleSheetChange(e.target.value)}>
                  {table.sheets.map((s) => (
                    <option key={s.name} value={s.name}>
                      {s.name} ({s.total_rows} {tr("dòng)")}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          {presets.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted">{tr("Cấu hình đã lưu:")}</span>
              {presets.map((p) => (
                <Button key={p.id} type="button" variant="outline" size="small" onClick={() => applyPreset(p)}>
                  <BookmarkCheck size={14} /> {p.name}
                </Button>
              ))}
            </div>
          )}

          <div className="lib-table-wrap">
            <table className="lib-table">
              <thead>
                <tr>
                  <th>{tr("Cột trong tệp")}</th>
                  <th>{tr("Độ tin cậy")}</th>
                  <th>{tr("Ánh xạ vào trường Hanami")}</th>
                  <th>{tr("Ví dụ dòng đầu")}</th>
                </tr>
              </thead>
              <tbody>
                {activeSheet.headers.map((header) => {
                  const sug = suggestions.find((s) => s.header === header);
                  const conf = sug?.confidence ?? "none";
                  return (
                    <tr key={header}>
                      <td className="font-semibold">{header}</td>
                      <td>
                        <span
                          className="status-badge"
                          data-tone={conf === "high" ? "correct" : conf === "medium" ? "consolidating" : "wrong"}
                        >
                          {conf === "high" ? tr("Cao") : conf === "medium" ? tr("Trung bình") : tr("Chưa ghép")}
                        </span>
                      </td>
                      <td>
                        <select
                          className="ops-input !mt-0"
                          aria-label={tr("Ánh xạ cột {0}", header)}
                          value={mapping[header] ?? ""}
                          onChange={(e) => setMapping((prev) => ({ ...prev, [header]: e.target.value }))}
                        >
                          <option value="">{tr("— Bỏ qua cột này —")}</option>
                          {fieldSpecs.map((spec) => (
                            <option key={spec.key} value={spec.key}>
                              {tr(spec.label_vi)}{spec.required ? " *" : ""} ({spec.key})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td lang="ja" className="text-xs text-muted max-w-xs truncate">
                        {activeSheet.rows[0]?.cells[header] || "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 rounded-xl border border-line bg-soft p-4 sm:grid-cols-3">
            {fieldSpecs.filter((s) => s.defaultable).map((spec) => (
              <label key={spec.key} className="text-xs font-medium">
                {tr("Giá trị mặc định:")} {tr(spec.label_vi)}
                <input
                  className="ops-input"
                  value={defaults[spec.key] ?? ""}
                  onChange={(e) => setDefaults((prev) => ({ ...prev, [spec.key]: e.target.value }))}
                />
              </label>
            ))}
            <label className="inline-flex min-h-11 items-center gap-2 text-sm sm:col-span-3">
              <input
                type="checkbox"
                checked={skipExamples}
                onChange={(e) => setSkipExamples(e.target.checked)}
              />
              {tr("Tự động bỏ qua dòng ví dụ mẫu (mã bắt đầu bằng EXAMPLE- / [MẪU])")}
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              className="ops-input !mt-0 max-w-xs"
              placeholder={tr("Tên lưu cấu hình ánh xạ…")}
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
            />
            <Button type="button" variant="outline" size="small" disabled={!presetName.trim()} onClick={() => void savePreset()}>
              {tr("Lưu ánh xạ")}
            </Button>
          </div>

          {missingRequired.length > 0 && (
            <p role="alert" className="text-sm font-semibold text-accent">
              {tr("Thiếu trường bắt buộc chưa ánh xạ:")} {missingRequired.map((f) => tr(f.label_vi)).join(", ")}.
            </p>
          )}

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">{tr("Xem trước 10 dòng đầu")}</h3>
            <div className="lib-table-wrap">
              <table className="lib-table">
                <thead>
                  <tr>
                    <th>{tr("Dòng")}</th>
                    {activeSheet.headers.slice(0, 6).map((h) => (
                      <th key={h}>{mapping[h] || h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {previewRows.map((r) => (
                    <tr key={r.row_number}>
                      <td className="tabular">{r.row_number}</td>
                      {activeSheet.headers.slice(0, 6).map((h) => (
                        <td key={h} lang="ja" className="max-w-44 truncate">{r.cells[h] || "—"}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2">
            <Button type="button" variant="outline" onClick={() => setStep(2)}>
              <ArrowLeft size={16} /> {tr("Đổi tệp")}
            </Button>
            <Button type="button" disabled={busy || missingRequired.length > 0} onClick={() => void runValidation()}>
              {busy ? tr("Đang kiểm tra…") : tr("Kiểm tra & xem trước")} <ArrowRight size={16} />
            </Button>
          </div>
        </section>
      )}

      {/* STEP 4: Validation & Quick Edit */}
      {step === 4 && (
        <WizardValidationStep
          isLesson={isLesson}
          rows={validatedRows}
          lessonIssues={lessonIssues}
          lessonOk={lessonOk}
          summary={summary}
          headers={activeSheet?.headers ?? []}
          mapping={mapping}
          busy={busy}
          onEditRow={handleEditRow}
          onRevalidate={() => void runValidation()}
          onBack={() => setStep(isLesson ? 2 : 3)}
          onNext={() => setStep(5)}
        />
      )}

      {/* STEP 5: Confirm & Chunked Commit */}
      {step === 5 && (
        <section className="surface grid gap-5 p-5 sm:p-6">
          {commitResult ? (
            <div className="grid gap-4">
              <div className="flex items-start gap-3">
                <CheckCircle2 size={26} className="mt-0.5 shrink-0 text-success" />
                <div>
                  <h2>{tr("Hoàn tất lần nhập")} {commitResult.batch_code}</h2>
                  <p className="mt-1 text-sm text-muted tabular">
                    {tr("Trạng thái:")} <strong>{commitResult.status}</strong>
                    {commitResult.replayed ? (" " + tr("(đã trả lại kết quả cũ, không ghi trùng)")) : ""} {tr("· Thời gian:")}{" "}
                    {commitResult.duration_ms} ms
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl border border-line p-3.5">
                  <span className="text-xs text-muted">{tr("Tạo mới")}</span>
                  <strong className="block text-xl text-success tabular">{commitResult.created_count}</strong>
                </div>
                <div className="rounded-xl border border-line p-3.5">
                  <span className="text-xs text-muted">{tr("Cập nhật nháp")}</span>
                  <strong className="block text-xl text-ink-blue tabular">{commitResult.updated_count}</strong>
                </div>
                <div className="rounded-xl border border-line p-3.5">
                  <span className="text-xs text-muted">{tr("Bỏ qua")}</span>
                  <strong className="block text-xl tabular">{commitResult.skipped_count}</strong>
                </div>
                <div className="rounded-xl border border-line p-3.5">
                  <span className="text-xs text-muted">{tr("Lỗi")}</span>
                  <strong className="block text-xl text-accent tabular">{commitResult.error_count}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href={isLesson ? "/quan-tri/hoc-lieu" : `/quan-tri/hoc-lieu/thu-vien?type=${entityType}`}
                  className={buttonVariants()}
                >
                  {tr("Mở")} {isLesson ? tr("danh sách bài học") : tr("Thư viện học liệu")}
                </Link>
                <Link href="/quan-tri/hoc-lieu/lich-su-nhap" className={buttonVariants({ variant: "outline" })}>
                  {tr("Xem lịch sử nhập")}
                </Link>
                <Button type="button" variant="ghost" onClick={resetWizard}>
                  {tr("Nhập tệp khác")}
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div>
                <h2>{tr("Xác nhận nhập hàng loạt")}</h2>
                <p className="mt-1 text-sm text-muted">
                  {tr("Tất cả học liệu mới được tạo ở trạng thái")} <strong>draft</strong> {tr("và")}{" "}
                  <strong>pending_editor_review</strong>{tr(". Không có dữ liệu đã xuất bản nào bị ghi đè.")}
                </p>
              </div>

              {!isLesson && (
                <fieldset className="grid gap-2.5">
                  <legend className="mb-1 text-sm font-semibold">{tr("Chiến lược xử lý dòng trùng lặp")}</legend>
                  {DUPLICATE_STRATEGIES.map((s) => (
                    <label key={s} className="cms-choice-row">
                      <input
                        type="radio"
                        name="duplicate_strategy"
                        value={s}
                        checked={strategy === s}
                        onChange={() => setStrategy(s)}
                      />
                      <span>
                        <strong className="block text-sm">{tr(DUPLICATE_STRATEGY_LABELS_VI[s].label)}</strong>
                        <span className="block text-xs text-muted">{tr(DUPLICATE_STRATEGY_LABELS_VI[s].desc)}</span>
                      </span>
                    </label>
                  ))}
                </fieldset>
              )}

              <div className="rounded-xl border border-line bg-soft p-4 text-sm grid gap-1.5 tabular">
                <p><strong>{tr("Loại học liệu:")}</strong> {tr(ENTITY_LABELS_VI[entityType])}</p>
                <p><strong>{tr("Tệp nguồn:")}</strong> {table?.file_name}</p>
                <p>
                  <strong>{tr("Số dòng sẽ gửi:")}</strong>{" "}
                  {isLesson
                    ? lessonPackages.length
                    : validatedRows.filter((r) => r.normalized && r.status !== "error" && r.status !== "skipped").length}
                </p>
                {!isLesson && (
                  <p aria-live="polite">{tr("Dự kiến tạo")} {plan.create}{tr(", cập nhật")} {plan.update}{tr(", bỏ qua")} {plan.skip} {tr("dòng.")}</p>
                )}
                {!isLesson && plan.conflict && <p role="alert" className="text-accent">{diagnosticError(tr, plan.conflict)}</p>}
                {summary.error > 0 && (
                  <p className="text-accent">
                    {tr("Lưu ý:")} {summary.error} {tr("dòng đang có lỗi sẽ không được gửi nhập.")}
                  </p>
                )}
              </div>

              {progress.total > 0 && (
                <div className="grid gap-2">
                  <div className="flex justify-between text-xs text-muted tabular">
                    <span>{tr("Đang xử lý theo lô an toàn (tối đa 500 dòng/lô)")}</span>
                    <span>
                      {progress.done}/{progress.total}
                    </span>
                  </div>
                  <div className="wizard-progress-track">
                    <div
                      className="wizard-progress-fill"
                      style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2">
                <Button type="button" variant="outline" disabled={busy} onClick={() => setStep(4)}>
                  <ArrowLeft size={16} /> {tr("Quay lại kiểm tra")}
                </Button>
                <Button type="button" disabled={busy || (!isLesson && !!plan.conflict)} onClick={() => void handleCommit()}>
                  {busy ? tr("Đang nhập dữ liệu…") : tr("Xác nhận nhập bản nháp")}
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
