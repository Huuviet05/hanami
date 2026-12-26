#!/usr/bin/env node
/**
 * Hanami · Công cụ chạy thử (dry-run) và đối chiếu bộ từ vựng dùng chung.
 * Không bao giờ ghi vào Supabase thật, không tự duyệt quyền, không gắn nhãn Mimi Kara cho dữ liệu thử.
 *
 * Cách dùng:
 *   node --import ./tests/fixtures/ts-resolve.mjs scripts/content/reconcile-word-sets.mjs --dry-run
 *   node --import ./tests/fixtures/ts-resolve.mjs scripts/content/reconcile-word-sets.mjs --dry-run --from-hanami-lessons
 *   node --import ./tests/fixtures/ts-resolve.mjs scripts/content/reconcile-word-sets.mjs --dry-run --input path/to/file.tsv
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { parseCsvBuffer } from "../../src/features/content/import/parsers/csv.ts";
import { parseJsonBuffer } from "../../src/features/content/import/parsers/json.ts";
import { suggestColumnMapping } from "../../src/features/content/import/mapping/aliases.ts";
import { applyColumnMapping } from "../../src/features/content/import/mapping/apply-mapping.ts";
import { validateMappedRow } from "../../src/features/content/import/validators/validate-rows.ts";
import { classifyInFileDuplicates } from "../../src/features/content/import/duplicates/classify.ts";
import { normalizePlacementList, slot } from "../../src/features/content/shared/placements.ts";
import { normalizedImportRowSchema } from "../../src/features/content/shared/types.ts";

const LEVEL_ORDER = ["N5", "N4", "N3", "N2", "N1"];

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

/** Tải 170 mục từ trong 20 bài học đã xuất bản của Hanami để đối chiếu chéo. */
export function loadPublishedLessonVocabulary() {
  const entries = [];
  for (const level of ["N5", "N3"]) {
    const dir = level === "N3" ? "seed/n3" : "seed";
    for (let i = 1; i <= 10; i++) {
      const lessonId = `LES-${level}-${String(i).padStart(3, "0")}`;
      const filePath = `${dir}/${lessonId}.json`;
      if (!existsSync(filePath)) continue;
      const doc = readJson(filePath);
      const lessonNum = i;
      doc.vocabulary.forEach((word, idx) => {
        entries.push({
          lesson_id: lessonId,
          lesson_number: lessonNum,
          lesson_title: doc.title_vi,
          topic: doc.topic ?? doc.title_vi,
          level: doc.level,
          source_order: idx + 1,
          source: doc.source,
          rights_status: doc.rights_status,
          ...word,
        });
      });
    }
  }
  return entries;
}

const LESSON_POS_MAP = {
  "na-adjective": "adjective",
  "i-adjective": "adjective",
  suffix: "noun",
  adnominal: "expression",
};

/** Chuyển 20 bài học đã xuất bản của Hanami thành dòng kiểm thử chuẩn (KHÔNG gắn nhãn Mimi Kara). */
export function buildHanamiTestWordRows() {
  return loadPublishedLessonVocabulary().map((w) => {
    const mappedPos = LESSON_POS_MAP[w.part_of_speech] ?? w.part_of_speech;
    const posNote = mappedPos !== w.part_of_speech ? ` Loại từ gốc bài học: ${w.part_of_speech}.` : "";
    return {
      word_code: `hn-pub-${w.sense_id.toLowerCase()}`,
      sense_id: `HNTEST-${w.sense_id}`,
      surface: w.surface,
      reading: w.reading,
      gloss_vi: w.gloss_vi,
      part_of_speech: mappedPos,
      level: w.level,
      topic: w.topic,
      example_ja: w.example_ja,
      example_vi: w.example_vi,
      note_vi: `Trích từ bài học Hanami ${w.lesson_id} (chỉ dùng kiểm thử luồng, không phải Mimi Kara).${posNote}`,
      source: "Hanami · Bài học đã xuất bản (môi trường thử)",
      collection_name: "Hanami (kiểm thử từ bài học)",
      edition: "1",
      unit_number: w.level === "N5" ? 1 : 2,
      group_name: w.lesson_title,
      lesson_number: w.lesson_number,
      source_order: w.source_order,
      audio_asset_id: "",
    };
  });
}

/** Chuyển TSV `seed/word-sets/*.tsv` hiện có về mảng dòng phẳng chuẩn Hanami. */
export function loadLocalTsvRows(tsvPath, levelHint = "N3") {
  const raw = readFileSync(tsvPath, "utf8");
  const parsed = parseCsvBuffer(Buffer.from(raw), tsvPath, "tsv");
  const sheet = parsed.sheets[0];
  return sheet.rows.map((r) => {
    const c = r.cells;
    const id = (c.id ?? "").trim();
    const wordCode = id ? `hn-${id}` : (c.word_code ?? "").trim();
    return {
      word_code: wordCode,
      sense_id: (c.sense_id ?? (wordCode ? `${wordCode}-01` : "")).trim(),
      surface: (c.surface ?? "").trim(),
      reading: (c.reading ?? "").trim(),
      gloss_vi: (c.gloss_vi ?? "").trim(),
      part_of_speech: (c.part_of_speech ?? "").trim(),
      level: (c.level ?? levelHint).trim().toUpperCase(),
      topic: (c.topic ?? c.group_name ?? "Từ vựng").trim(),
      example_ja: (c.example_ja ?? "").trim(),
      example_vi: (c.example_vi ?? "").trim(),
      note_vi: (c.note_vi ?? "").trim(),
      source: (c.source ?? "Tự biên soạn cho Hanami (chưa thuộc mục lục Mimi Kara)").trim(),
      collection_name: (c.collection_name ?? "Từ vựng theo chủ đề Hanami").trim(),
      edition: (c.edition ?? "1").trim(),
      unit_number: (c.unit_number ?? c.unit ?? "1").trim(),
      group_name: (c.group_name ?? c.topic ?? "Tổng hợp").trim(),
      lesson_number: (c.lesson_number ?? c.lesson ?? "").trim(),
      source_order: (c.source_order ?? c.position ?? String(r.row_number)).trim(),
      source_range: (c.source_range ?? "").trim(),
      audio_asset_id: (c.audio_asset_id ?? "").trim(),
    };
  });
}

/** Tải chỉ mục JMdict & JLPT cục bộ nếu có trên máy người biên tập. */
export function loadLocalDictionaries() {
  const jmdictPath = "out/jmdict-review.json";
  const jlptPath = "out/jlpt-reference.json";
  const hasJmdict = existsSync(jmdictPath);
  const hasJlpt = existsSync(jlptPath);
  return {
    hasJmdict,
    hasJlpt,
    jmdict: hasJmdict ? readJson(jmdictPath).words : null,
    jlpt: hasJlpt ? readJson(jlptPath) : null,
  };
}

/**
 * Kiểm tra định dạng, trùng lặp, đối chiếu với 170 từ bài học đã xuất bản,
 * phát hiện thiếu số thứ tự và soát ngôn ngữ (JMdict/JLPT + tự/tha động từ).
 * Hàm thuần — không ghi DB.
 */
export function reconcileWordRows(
  rawItems,
  {
    lessonVocab = [],
    libraryItems = [],
    dictionaries = { hasJmdict: false, hasJlpt: false, jmdict: null, jlpt: null },
    sourceLabel = "unknown",
  } = {},
) {
  const buf = Buffer.from(JSON.stringify(rawItems), "utf8");
  const sheet = parseJsonBuffer(buf, "reconcile.json", "vocabulary").sheets[0];
  const mapping = Object.fromEntries(
    suggestColumnMapping(sheet.headers, "vocabulary").map((x) => [x.header, x.field]),
  );
  const mapped = applyColumnMapping(sheet.rows, mapping, {}, sheet.name, true);
  const validated = classifyInFileDuplicates(
    mapped.map((row) => validateMappedRow("vocabulary", row)),
  );

  // Lập chỉ mục đối chiếu từ bài học đã xuất bản và kho độc lập
  const lessonByCode = new Map();
  const lessonBySurfRead = new Map();
  const lessonBySurf = new Map();
  const lessonByRead = new Map();
  for (const w of lessonVocab) {
    lessonByCode.set(w.sense_id, w);
    const srKey = `${w.surface}\u001f${w.reading}`;
    if (!lessonBySurfRead.has(srKey)) lessonBySurfRead.set(srKey, []);
    lessonBySurfRead.get(srKey).push(w);
    if (!lessonBySurf.has(w.surface)) lessonBySurf.set(w.surface, []);
    lessonBySurf.get(w.surface).push(w);
    if (!lessonByRead.has(w.reading)) lessonByRead.set(w.reading, []);
    lessonByRead.get(w.reading).push(w);
  }

  const libByCode = new Map(libraryItems.map((x) => [x.code, x]));
  const libBySurfRead = new Map();
  for (const x of libraryItems) {
    const k = `${x.primary_text}\u001f${x.reading_text ?? ""}`;
    if (!libBySurfRead.has(k)) libBySurfRead.set(k, []);
    libBySurfRead.get(k).push(x);
  }

  // Nếu có JMdict cục bộ, tạo chỉ mục nhanh chỉ cho các mặt chữ có mặt trong lô
  const jmdictBySurface = new Map();
  if (dictionaries.jmdict) {
    const needed = new Set(validated.map((r) => r.normalized?.primary_text).filter(Boolean));
    for (const entry of dictionaries.jmdict) {
      for (const kf of entry.kanji) {
        if (!needed.has(kf.text)) continue;
        if (!jmdictBySurface.has(kf.text)) jmdictBySurface.set(kf.text, []);
        jmdictBySurface.get(kf.text).push(entry);
      }
      // Hỗ trợ từ viết bằng kana thuần (không có kanji)
      if (entry.kanji.length === 0) {
        for (const kn of entry.kana) {
          if (!needed.has(kn.text)) continue;
          if (!jmdictBySurface.has(kn.text)) jmdictBySurface.set(kn.text, []);
          jmdictBySurface.get(kn.text).push(entry);
        }
      }
    }
  }

  const allows = (list, key) => !Array.isArray(list) || list.includes("*") || list.includes(key);
  const errors = [];
  const reviewQueue = [];
  const seenSlots = new Map();
  const groupStats = new Map();
  const uniqueSenseCodes = new Set();
  const validRows = [];
  let reusedCount = 0;
  let newCount = 0;
  let totalPlacements = 0;
  let duplicateCount = 0;
  let conflictCount = 0;
  let lingVerifiedCount = 0;

  for (const r of validated) {
    if (r.status === "skipped") continue;
    if (r.status === "error" || !r.normalized) {
      errors.push({
        row_number: r.row_number,
        code: r.raw.sense_id || r.raw.word_code || "",
        issues: r.issues,
      });
      continue;
    }

    const n = normalizedImportRowSchema.parse(r.normalized);
    if (r.duplicate?.scope === "file") {
      if (r.duplicate.kind === "exact_code" || r.duplicate.kind === "exact_content") {
        duplicateCount++;
      } else {
        conflictCount++;
        reviewQueue.push({
          row_number: r.row_number,
          code: n.code,
          surface: n.primary_text,
          reading: n.reading_text,
          reason_kind: r.duplicate.kind,
          message_vi: r.duplicate.message_vi,
        });
      }
    }

    // Đối chiếu với kho độc lập và bài học đã xuất bản
    const srKey = `${n.primary_text}\u001f${n.reading_text ?? ""}`;
    const libExact = libByCode.get(n.code);
    const libMatches = libBySurfRead.get(srKey) ?? [];
    const lessonCodeMatch = lessonByCode.get(n.code);
    const lessonSrMatches = lessonBySurfRead.get(srKey) ?? [];
    const lessonSurfMatches = (lessonBySurf.get(n.primary_text) ?? []).filter((w) => w.reading !== n.reading_text);
    const lessonReadMatches = (lessonByRead.get(n.reading_text ?? "") ?? []).filter((w) => w.surface !== n.primary_text);

    let reused = false;
    if (libExact) {
      if (libExact.primary_text === n.primary_text && libExact.reading_text === n.reading_text && libExact.meaning_vi.toLowerCase() === n.meaning_vi.toLowerCase()) {
        reused = true;
      } else {
        conflictCount++;
        reviewQueue.push({
          row_number: r.row_number,
          code: n.code,
          surface: n.primary_text,
          reading: n.reading_text,
          reason_kind: "library_code_conflict",
          message_vi: `Mã ${n.code} đã tồn tại trong kho độc lập với nghĩa hoặc cách đọc khác.`,
        });
      }
    } else if (libMatches.some((x) => x.meaning_vi.toLowerCase() === n.meaning_vi.toLowerCase())) {
      reused = true;
    } else if (lessonCodeMatch || lessonSrMatches.length > 0) {
      const ref = lessonCodeMatch ?? lessonSrMatches[0];
      if (ref.surface === n.primary_text && ref.reading === n.reading_text && ref.gloss_vi.toLowerCase() === n.meaning_vi.toLowerCase()) {
        reused = true;
        reviewQueue.push({
          row_number: r.row_number,
          code: n.code,
          surface: n.primary_text,
          reading: n.reading_text,
          reason_kind: "matches_published_lesson",
          lesson_id: ref.lesson_id,
          message_vi: `Khớp nghĩa & cách đọc với từ trong bài học đã xuất bản ${ref.lesson_id} (${ref.sense_id}). Xem xét dùng lại mã ${ref.sense_id}.`,
        });
      } else {
        conflictCount++;
        reviewQueue.push({
          row_number: r.row_number,
          code: n.code,
          surface: n.primary_text,
          reading: n.reading_text,
          reason_kind: "lesson_meaning_conflict",
          lesson_id: ref.lesson_id,
          message_vi: `Cùng chữ/cách đọc nhưng khác nghĩa với bài ${ref.lesson_id}: "${ref.gloss_vi}" vs "${n.meaning_vi}". Cần duyệt thủ công.`,
        });
      }
    } else if (lessonSurfMatches.length > 0) {
      conflictCount++;
      reviewQueue.push({
        row_number: r.row_number,
        code: n.code,
        surface: n.primary_text,
        reading: n.reading_text,
        reason_kind: "same_surface_diff_reading",
        lesson_id: lessonSurfMatches[0].lesson_id,
        message_vi: `Cùng mặt chữ khác cách đọc với ${lessonSurfMatches[0].reading} (vd 開く あく/ひらく). Không tự gộp.`,
      });
    } else if (lessonReadMatches.length > 0) {
      reviewQueue.push({
        row_number: r.row_number,
        code: n.code,
        surface: n.primary_text,
        reading: n.reading_text,
        reason_kind: "same_reading_diff_meaning",
        lesson_id: lessonReadMatches[0].lesson_id,
        message_vi: `Đồng âm khác mặt chữ với ${lessonReadMatches[0].surface} (${n.reading_text}, vd 橋/箸). Giữ riêng.`,
      });
    }

    if (reused) reusedCount++;
    else newCount++;
    uniqueSenseCodes.add(n.code);

    // Kiểm tra ngôn ngữ qua JMdict & JLPT cục bộ (tách biệt với kiểm tra định dạng!)
    let lingStatus = { checked: false, reading_match: null, pos_match: null, level_match: null, transitivity: null };
    if (dictionaries.jmdict) {
      const entries = jmdictBySurface.get(n.primary_text) ?? [];
      const matchedSenses = [];
      for (const entry of entries) {
        const kanaMatch = entry.kana.some((k) => k.text === n.reading_text && allows(k.appliesToKanji, n.primary_text));
        if (!kanaMatch) continue;
        for (const s of entry.sense) {
          if (allows(s.appliesToKanji, n.primary_text) && allows(s.appliesToKana, n.reading_text)) {
            matchedSenses.push(s);
          }
        }
      }
      const tags = matchedSenses.flatMap((s) => s.partOfSpeech ?? []);
      const posOk = n.subtype === "noun"
        ? tags.includes("n")
        : n.subtype === "verb"
          ? tags.some((t) => /^v[15ks]/.test(t))
          : n.subtype === "adjective"
            ? tags.some((t) => t.startsWith("adj-"))
            : matchedSenses.length > 0;
      const vi = tags.includes("vi");
      const vt = tags.includes("vt");
      const jlptOk = dictionaries.jlpt
        ? Boolean(dictionaries.jlpt[n.primary_text]?.some((x) => x.reading === n.reading_text && `N${x.level}` === n.level))
        : null;
      lingStatus = {
        checked: true,
        reading_match: matchedSenses.length > 0,
        pos_match: posOk,
        level_match: jlptOk,
        transitivity: vi && vt ? "vi+vt" : vi ? "vi" : vt ? "vt" : null,
      };
      if (lingStatus.reading_match && lingStatus.pos_match) lingVerifiedCount++;
      else {
        reviewQueue.push({
          row_number: r.row_number,
          code: n.code,
          surface: n.primary_text,
          reading: n.reading_text,
          reason_kind: "dictionary_mismatch",
          message_vi: `Chưa khớp JMdict (reading_match=${lingStatus.reading_match}, pos_match=${lingStatus.pos_match}, level_match=${lingStatus.level_match}).`,
        });
      }
    }

    // Kiểm tra vị trí trong bộ & phát hiện trùng slot / thiếu số thứ tự
    const plist = normalizePlacementList(n.data.placements);
    for (const p of plist) {
      totalPlacements++;
      const slotKey = `${n.level}|${slot({
        series: p.collection_name,
        edition: p.edition,
        unit: p.unit_number,
        title: p.group_name,
        lesson: p.lesson_number,
        position: p.source_order,
        source_range: p.source_range ?? null,
      })}`;
      if (seenSlots.has(slotKey)) {
        errors.push({
          row_number: r.row_number,
          code: n.code,
          issues: [{
            row: r.row_number,
            column: "placements",
            code: n.code,
            severity: "error",
            reason_vi: `Trùng vị trí gốc ${p.collection_name} · ${n.level} · Unit ${p.unit_number} · ${p.group_name}${p.lesson_number ? " · Bài " + p.lesson_number : ""} · #${p.source_order} (đã dùng ở dòng ${seenSlots.get(slotKey)}).`,
            guidance_vi: "Kiểm tra lại số thứ tự gốc trong tệp nguồn.",
          }],
        });
      } else {
        seenSlots.set(slotKey, r.row_number);
      }

      const gKey = `${n.level}|${p.collection_name}|${p.edition}|${p.unit_number}|${p.group_name}|${p.lesson_number ?? "none"}`;
      if (!groupStats.has(gKey)) {
        groupStats.set(gKey, {
          level: n.level,
          collection_name: p.collection_name,
          edition: p.edition,
          unit_number: p.unit_number,
          group_name: p.group_name,
          lesson_number: p.lesson_number,
          orders: [],
          senses: new Set(),
          source_rows: 0,
          reused_senses: 0,
          new_senses: 0,
        });
      }
      const g = groupStats.get(gKey);
      g.orders.push(p.source_order);
      g.senses.add(n.code);
      g.source_rows++;
      if (reused) g.reused_senses++;
      else g.new_senses++;
    }

    validRows.push({ ...n, _ling: lingStatus });
  }

  // Phát hiện số thứ tự bị thiếu trong mỗi Unit/Bài
  const groups = [...groupStats.values()]
    .sort((a, b) =>
      LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level) ||
      a.unit_number - b.unit_number ||
      (a.lesson_number ?? 0) - (b.lesson_number ?? 0),
    )
    .map((g) => {
      const uniqueOrders = [...new Set(g.orders)].sort((a, b) => a - b);
      const min = uniqueOrders[0] ?? 0;
      const max = uniqueOrders.at(-1) ?? 0;
      const missing = [];
      for (let num = min; num <= max; num++) {
        if (!uniqueOrders.includes(num)) missing.push(num);
      }
      return {
        level: g.level,
        collection_name: g.collection_name,
        edition: g.edition,
        unit_number: g.unit_number,
        group_name: g.group_name,
        lesson_number: g.lesson_number,
        source_rows: g.source_rows,
        unique_senses: g.senses.size,
        new_senses: g.new_senses,
        reused_senses: g.reused_senses,
        min_order: min,
        max_order: max,
        missing_numbers: missing,
      };
    });

  const digest = sha256(JSON.stringify(validRows.map(({ _ling, ...rest }) => {
    void _ling;
    return rest;
  })));

  return {
    source_label: sourceLabel,
    dry_run: true,
    format_validation_only: !dictionaries.hasJmdict,
    linguistic_approval: false, // Luôn false — kiểm tra tự động không thay thế người duyệt!
    dictionary_sources: [
      dictionaries.hasJmdict ? "JMdict (out/jmdict-review.json)" : null,
      dictionaries.hasJlpt ? "JLPT Reference (out/jlpt-reference.json)" : null,
    ].filter(Boolean),
    summary: {
      source_rows: rawItems.length,
      format_valid_rows: validRows.length,
      total_placements: totalPlacements,
      unique_senses: uniqueSenseCodes.size,
      new_senses: newCount,
      reused_senses: reusedCount,
      duplicates: duplicateCount,
      conflicts_for_review: conflictCount,
      errors: errors.length,
      linguistically_checked_match: dictionaries.hasJmdict ? lingVerifiedCount : null,
      published_lesson_vocab_reference: lessonVocab.length,
      batch_digest_sha256: digest,
    },
    groups,
    errors,
    review_queue: reviewQueue,
    chunks: chunkArray(
      validRows.map(({ _ling, ...rest }) => {
        void _ling;
        return rest;
      }),
      500,
    ),
  };
}

function chunkArray(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const fromLessons = args.includes("--from-hanami-lessons");
  const inputIdx = args.indexOf("--input");
  const inputPath = inputIdx >= 0 ? args[inputIdx + 1] : null;

  let rawItems;
  let sourceLabel;
  let outputStem;
  if (fromLessons) {
    rawItems = buildHanamiTestWordRows();
    sourceLabel = "Hanami · 20 bài học đã xuất bản (môi trường thử, KHÔNG phải Mimi Kara)";
    outputStem = "hanami-lessons-test";
  } else if (inputPath) {
    if (inputPath.endsWith(".json")) {
      rawItems = readJson(inputPath);
    } else {
      rawItems = loadLocalTsvRows(inputPath);
    }
    sourceLabel = inputPath;
    outputStem = "custom-input";
  } else {
    rawItems = loadLocalTsvRows("seed/word-sets/N3.tsv", "N3");
    sourceLabel = "seed/word-sets/N3.tsv (40 từ tự soạn theo chủ đề, KHÔNG phải Mimi Kara)";
    outputStem = "hanami-n3-topics";
  }

  const lessonVocab = loadPublishedLessonVocabulary();
  const dictionaries = loadLocalDictionaries();
  const report = reconcileWordRows(rawItems, {
    lessonVocab,
    dictionaries,
    sourceLabel,
  });

  mkdirSync("out/word-sets", { recursive: true });
  writeFileSync(
    `out/word-sets/${outputStem}-reconciliation.json`,
    JSON.stringify({ ...report, chunks: undefined, errors: undefined, review_queue: undefined }, null, 2) + "\n",
  );
  writeFileSync(
    `out/word-sets/${outputStem}-error-report.json`,
    JSON.stringify({ source_label: sourceLabel, errors: report.errors, review_queue: report.review_queue }, null, 2) + "\n",
  );
  report.chunks.forEach((chunk, idx) => {
    const flatBatch = chunk.map((r) => {
      const plist = normalizePlacementList(r.data.placements);
      const first = plist[0];
      return {
        word_code: r.secondary_code ?? "",
        sense_id: r.code,
        surface: r.primary_text,
        reading: r.reading_text ?? "",
        gloss_vi: r.meaning_vi,
        part_of_speech: r.subtype ?? "noun",
        level: r.level,
        topic: r.topic,
        example_ja: r.data.example_ja ?? "",
        example_vi: r.data.example_vi ?? "",
        note_vi: r.data.note_vi ?? "",
        source: r.source,
        audio_asset_id: r.audio_asset_id ?? "",
        ...(plist.length === 1
          ? {
              collection_name: first.collection_name,
              edition: first.edition,
              unit_number: String(first.unit_number),
              group_name: first.group_name,
              lesson_number: first.lesson_number !== null ? String(first.lesson_number) : "",
              source_order: String(first.source_order),
              source_range: first.source_range ?? "",
            }
          : { placements: JSON.stringify(r.data.placements ?? []) }),
      };
    });
    writeFileSync(
      `out/word-sets/${outputStem}-batch-${idx + 1}.json`,
      JSON.stringify(flatBatch, null, 2) + "\n",
    );
  });

  console.log(JSON.stringify({
    output_stem: outputStem,
    dry_run: true,
    linguistic_approval: false,
    summary: report.summary,
    groups: report.groups,
    errors_count: report.errors.length,
    review_queue_count: report.review_queue.length,
    batch_files: report.chunks.length,
  }, null, 2));
}
