import { randomUUID } from "node:crypto";

type ItemRow = {
  id: string;
  item_type: string;
  code: string;
  secondary_code: string | null;
  level: string;
  topic: string;
  subtype: string | null;
  primary_text: string;
  reading_text: string | null;
  meaning_vi: string;
  search_text: string;
  data: Record<string, unknown>;
  audio_asset_id: string | null;
  image_asset_id: string | null;
  source: string;
  rights_status: string;
  status: string;
  version: number;
  content_hash: string;
  created_by: string;
  updated_by: string;
  last_import_batch_id: string | null;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
};

type BatchRow = {
  id: string;
  batch_code: string;
  idempotency_key: string;
  actor_id: string;
  actor_label: string;
  entity_type: string;
  source_format: string;
  file_name: string;
  sheet_name: string | null;
  duplicate_strategy: string;
  status: string;
  total_rows: number;
  created_count: number;
  updated_count: number;
  skipped_count: number;
  error_count: number;
  duration_ms: number;
  chunks: number[];
  undone_at: string | null;
  undo_reason: string | null;
  created_at: string;
  completed_at: string | null;
  items: {
    row_number: number;
    sheet_name: string | null;
    item_code: string | null;
    action: string;
    target_item_id: string | null;
    previous_version: number | null;
    resulting_version: number | null;
    column_name: string | null;
    error_message_vi: string | null;
    guidance_vi: string | null;
  }[];
};

function foldVi(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

export function createContentLibraryStore(getAssets: () => { bucket: string; name: string; size: number; mimetype: string }[], getRevisions: () => { id: string; lesson_id: string; revision: number; body: { title_vi?: string }; published_at: string | null; withdrawn_at: string | null }[]) {
  const items = new Map<string, ItemRow>();
  const revisions = new Map<string, { version: number; action: string; reason: string | null; snapshot: ItemRow; created_at: string }[]>();
  const links = new Map<string, { item_id: string; sort_order: number; linked_version: number }[]>();
  const batches = new Map<string, BatchRow>();
  const presets = new Map<string, { id: string; name: string; entity_type: string; mapping: Record<string, string>; defaults: Record<string, string>; updated_at: string }>();

  const hasLink = (itemId: string) => {
    for (const arr of links.values()) {
      if (arr.some((l) => l.item_id === itemId)) return true;
    }
    return false;
  };

  function handle(
    rpcName: string,
    input: Record<string, unknown>,
    actor: { id: string; email: string; role: string },
    send: (data: unknown, status?: number) => void,
  ): boolean {
    const isStaff = actor.role === "editor" || actor.role === "admin";
    const isAdmin = actor.role === "admin";

    if (
      ![
        "content_library_overview",
        "list_content_items",
        "get_content_item",
        "upsert_content_item",
        "archive_content_items",
        "detect_content_duplicates",
        "commit_content_import",
        "commit_lesson_import_batch",
        "list_import_batches",
        "get_import_batch",
        "preview_undo_import_batch",
        "stop_content_import",
        "undo_import_batch",
        "sync_lesson_content_links",
        "list_mapping_presets",
        "save_mapping_preset",
        "match_unlinked_assets",
        "link_assets_to_content",
      ].includes(rpcName)
    ) {
      return false;
    }

    if (!isStaff) {
      send({ code: "42501", message: "permission denied" }, 403);
      return true;
    }

    if (rpcName === "content_library_overview") {
      const revs = getRevisions().filter((r) => !r.withdrawn_at);
      const active = [...items.values()].filter((i) => i.status !== "archived");
      const assets = getAssets();
      const byType = { vocabulary: 0, kanji: 0, grammar: 0, question: 0, dialogue: 0 } as Record<string, number>;
      const byLevel = { N5: 0, N4: 0, N3: 0, N2: 0, N1: 0 } as Record<string, number>;
      for (const i of active) {
        byType[i.item_type] = (byType[i.item_type] ?? 0) + 1;
        byLevel[i.level] = (byLevel[i.level] ?? 0) + 1;
      }
      send({
        lessons_total: revs.length,
        lessons_draft: revs.filter((r) => !r.published_at).length,
        lessons_published: revs.filter((r) => Boolean(r.published_at)).length,
        by_type: byType,
        by_level: byLevel,
        draft_count: [...items.values()].filter((i) => i.status === "draft").length,
        published_count: [...items.values()].filter((i) => i.status === "published").length,
        archived_count: [...items.values()].filter((i) => i.status === "archived").length,
        pending_review_count: active.filter((i) => i.rights_status === "pending_editor_review").length,
        missing_audio_count: active.filter(
          (i) =>
            ["vocabulary", "dialogue", "question"].includes(i.item_type) &&
            (!i.audio_asset_id || !assets.some((a) => a.bucket === "lesson-audio" && a.name === i.audio_asset_id)),
        ).length,
        assets_audio_count: assets.filter((a) => a.bucket === "lesson-audio").length,
        assets_media_count: assets.filter((a) => a.bucket === "lesson-media").length,
        recent_imports: [...batches.values()]
          .sort((a, b) => b.created_at.localeCompare(a.created_at))
          .slice(0, 5)
          .map((b) => ({
            id: b.id,
            batch_code: b.batch_code,
            entity_type: b.entity_type,
            source_format: b.source_format,
            file_name: b.file_name,
            status: b.status,
            total_rows: b.total_rows,
            created_count: b.created_count,
            updated_count: b.updated_count,
            skipped_count: b.skipped_count,
            error_count: b.error_count,
            duration_ms: b.duration_ms,
            created_at: b.created_at,
          })),
      });
      return true;
    }

    if (rpcName === "list_content_items") {
      const f = (input.filters ?? {}) as Record<string, unknown>;
      const q = f.query ? foldVi(String(f.query)) : "";
      const assets = getAssets();
      const filtered = [...items.values()].filter((i) => {
        if (f.item_type && i.item_type !== f.item_type) return false;
        if (f.level && i.level !== f.level) return false;
        if (f.status === "all") {
          // include all
        } else if (f.status) {
          if (i.status !== f.status) return false;
        } else if (i.status === "archived") {
          return false;
        }
        if (f.topic && i.topic !== f.topic) return false;
        if (Array.isArray(f.ids) && f.ids.length > 0 && !f.ids.includes(i.id)) return false;
        if (q) {
          const hay = foldVi(`${i.search_text} ${i.code} ${i.primary_text} ${i.reading_text ?? ""} ${i.meaning_vi}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });
      const page = Math.max(1, Number(f.page) || 1);
      const size = Math.min(100, Math.max(1, Number(f.page_size) || 25));
      const slice = filtered.slice((page - 1) * size, page * size).map((i) => ({
        ...i,
        linked_lessons_count: [...links.values()].filter((arr) => arr.some((l) => l.item_id === i.id)).length,
        audio_exists: i.audio_asset_id ? assets.some((a) => a.bucket === "lesson-audio" && a.name === i.audio_asset_id) : null,
        image_exists: i.image_asset_id ? assets.some((a) => a.bucket === "lesson-media" && a.name === i.image_asset_id) : null,
      }));
      const topics = [...new Set([...items.values()].filter((i) => !f.item_type || i.item_type === f.item_type).map((i) => i.topic))].sort();
      send({ items: slice, total: filtered.length, page, page_size: size, topics, snapshot: filtered.map(i => i.id + i.version).join('/') || 'empty' });
      return true;
    }

    if (rpcName === "get_content_item") {
      const item = items.get(String(input.p_id));
      if (!item) {
        send(null);
        return true;
      }
      const linked = [...links.entries()]
        .filter(([, arr]) => arr.some((l) => l.item_id === item.id))
        .map(([revId, arr]) => {
          const rev = getRevisions().find((r) => r.id === revId);
          const l = arr.find((x) => x.item_id === item.id)!;
          return {
            lesson_revision_id: revId,
            lesson_id: rev?.lesson_id ?? "UNKNOWN",
            revision: rev?.revision ?? 1,
            title_vi: rev?.body.title_vi ?? rev?.lesson_id ?? "—",
            published_at: rev?.published_at ?? null,
            linked_version: l.linked_version,
          };
        });
      send({
        item,
        revisions: (revisions.get(item.id) ?? []).map((rv) => ({
          version: rv.version,
          action: rv.action,
          reason: rv.reason,
          created_at: rv.created_at,
        })),
        linked_lessons: linked,
      });
      return true;
    }

    if (rpcName === "upsert_content_item") {
      const p = input.payload as Record<string, unknown>;
      const now = new Date().toISOString();
      if (p.id) {
        const existing = items.get(String(p.id));
        if (!existing) {
          send({ message: "NOT_FOUND" }, 404);
          return true;
        }
        if (existing.status === "published") {
          send({ message: "PUBLISHED_IMMUTABLE" }, 400);
          return true;
        }
        if (existing.version !== Number(p.expected_version)) {
          send({ conflict: true, id: existing.id, current_version: existing.version, updated_at: existing.updated_at });
          return true;
        }
        const updated: ItemRow = {
          ...existing,
          level: String(p.level ?? existing.level),
          topic: String(p.topic ?? existing.topic),
          subtype: (p.subtype as string | null) ?? existing.subtype,
          primary_text: String(p.primary_text ?? existing.primary_text),
          reading_text: (p.reading_text as string | null) ?? null,
          meaning_vi: String(p.meaning_vi ?? existing.meaning_vi),
          search_text: String(p.search_text ?? existing.search_text),
          data: (p.data as Record<string, unknown>) ?? existing.data,
          audio_asset_id: (p.audio_asset_id as string | null) ?? null,
          image_asset_id: (p.image_asset_id as string | null) ?? null,
          source: String(p.source ?? existing.source),
          content_hash: String(p.content_hash ?? existing.content_hash),
          version: existing.version + 1,
          updated_by: actor.id,
          updated_at: now,
        };
        items.set(updated.id, updated);
        revisions.get(updated.id)?.unshift({ version: updated.version, action: "update", reason: String(p.reason ?? "") || null, snapshot: { ...updated }, created_at: now });
        send({ conflict: false, id: updated.id, code: updated.code, version: updated.version, updated_at: now });
        return true;
      }
      const code = String(p.code ?? "");
      if ([...items.values()].some((i) => i.item_type === p.item_type && i.code === code)) {
        send({ message: `DUPLICATE_CODE ${code}` }, 400);
        return true;
      }
      const row: ItemRow = {
        id: randomUUID(),
        item_type: String(p.item_type),
        code,
        secondary_code: (p.secondary_code as string | null) ?? null,
        level: String(p.level ?? "N5"),
        topic: String(p.topic ?? "Giao tiếp"),
        subtype: (p.subtype as string | null) ?? null,
        primary_text: String(p.primary_text ?? ""),
        reading_text: (p.reading_text as string | null) ?? null,
        meaning_vi: String(p.meaning_vi ?? ""),
        search_text: String(p.search_text ?? ""),
        data: (p.data as Record<string, unknown>) ?? {},
        audio_asset_id: (p.audio_asset_id as string | null) ?? null,
        image_asset_id: (p.image_asset_id as string | null) ?? null,
        source: String(p.source ?? "Tự biên soạn cho Hanami"),
        rights_status: "pending_editor_review",
        status: "draft",
        version: 1,
        content_hash: String(p.content_hash ?? "0".repeat(64)),
        created_by: actor.id,
        updated_by: actor.id,
        last_import_batch_id: null,
        created_at: now,
        updated_at: now,
        archived_at: null,
      };
      items.set(row.id, row);
      revisions.set(row.id, [{ version: 1, action: "create", reason: null, snapshot: { ...row }, created_at: now }]);
      send({ conflict: false, id: row.id, code: row.code, version: 1, updated_at: now });
      return true;
    }

    if (rpcName === "archive_content_items") {
      const p = input.payload as { ids?: string[]; action?: string };
      let changed = 0;
      const blocked: { id: string; code: string; reason_vi: string }[] = [];
      for (const id of p.ids ?? []) {
        const it = items.get(id);
        if (!it) continue;
        if (p.action === "restore") {
          if (it.status === "archived") {
            it.status = "draft";
            it.archived_at = null;
            it.version++;
            changed++;
          }
        } else {
          if (it.status === "published") {
            blocked.push({ id, code: it.code, reason_vi: "Mục đã xuất bản." });
          } else if (hasLink(id)) {
            blocked.push({ id, code: it.code, reason_vi: "Mục đang được liên kết trong bài học." });
          } else if (it.status !== "archived") {
            it.status = "archived";
            it.archived_at = new Date().toISOString();
            it.version++;
            changed++;
          }
        }
      }
      send({ changed, blocked });
      return true;
    }

    if (rpcName === "detect_content_duplicates") {
      const p = input.payload as { item_type: string; rows: { row_number: number; code: string; primary_text: string; reading_text: string; meaning_vi: string; content_hash: string }[] };
      const all = [...items.values()].filter((i) => i.item_type === p.item_type);
      const matches = [];
      for (const r of p.rows ?? []) {
        const byCode = all.find((i) => i.code === r.code);
        const byHash = !byCode ? all.find((i) => i.status !== "archived" && i.content_hash === r.content_hash) : undefined;
        const bySurf = !byCode && !byHash ? all.find((i) => i.status !== "archived" && i.primary_text === r.primary_text && (i.reading_text ?? "") !== r.reading_text) : undefined;
        const byRead = !byCode && !byHash && !bySurf ? all.find((i) => i.status !== "archived" && r.reading_text && i.reading_text === r.reading_text && i.meaning_vi.toLowerCase() !== r.meaning_vi.toLowerCase()) : undefined;
        const hit = byCode ?? byHash ?? bySurf ?? byRead;
        if (!hit) continue;
        const match_kind = byCode
          ? r.content_hash === byCode.content_hash
            ? "exact_content"
            : "exact_code"
          : byHash
            ? "exact_content"
            : bySurf
              ? "same_surface_diff_reading"
              : "same_reading_diff_meaning";
        matches.push({ row_number: r.row_number, match_kind, existing: hit });
      }
      send({ matches });
      return true;
    }

    if (rpcName === "commit_content_import") {
      const p = input.payload as Record<string, unknown>;
      const key = String(p.idempotency_key ?? "");
      let batch = [...batches.values()].find((b) => b.actor_id === actor.id && b.idempotency_key === key);
      const chunkIndex = Number(p.chunk_index ?? 0);
      if (batch && (!p.batch_id || batch.chunks.includes(chunkIndex))) {
        send({
          replayed: true,
          batch_id: batch.id,
          batch_code: batch.batch_code,
          status: batch.status,
          total_rows: batch.total_rows,
          created_count: batch.created_count,
          updated_count: batch.updated_count,
          skipped_count: batch.skipped_count,
          error_count: batch.error_count,
          duration_ms: batch.duration_ms,
        });
        return true;
      }
      const now = new Date().toISOString();
      if (!batch) {
        batch = {
          id: randomUUID(),
          batch_code: `IMP-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
          idempotency_key: key,
          actor_id: actor.id,
          actor_label: actor.email.split("@")[0],
          entity_type: String(p.entity_type),
          source_format: String(p.source_format ?? "xlsx"),
          file_name: String(p.file_name ?? "import.xlsx"),
          sheet_name: (p.sheet_name as string | null) ?? null,
          duplicate_strategy: String(p.duplicate_strategy ?? "skip"),
          status: "processing",
          total_rows: Number(p.total_rows ?? 0),
          created_count: 0,
          updated_count: 0,
          skipped_count: 0,
          error_count: 0,
          duration_ms: Number(p.duration_ms ?? 12),
          chunks: [],
          undone_at: null,
          undo_reason: null,
          created_at: now,
          completed_at: null,
          items: [],
        };
        batches.set(batch.id, batch);
      }
      const strategy = String(p.duplicate_strategy ?? "skip");
      for (const raw of (p.rows as Record<string, unknown>[]) ?? []) {
        let code = String(raw.code ?? "");
        const existing = [...items.values()].find((i) => i.item_type === batch!.entity_type && i.code === code);
        if (existing) {
          if (strategy === "skip") {
            batch.skipped_count++;
            batch.items.push({ row_number: Number(raw.row_number ?? 0), sheet_name: null, item_code: code, action: "skipped", target_item_id: existing.id, previous_version: existing.version, resulting_version: existing.version, column_name: null, error_message_vi: "Bỏ qua trùng mã", guidance_vi: null });
            continue;
          }
          if (strategy === "update_draft" || strategy === "correction_draft") {
            if (existing.status === "published") {
              batch.error_count++;
              continue;
            }
            const prev = { ...existing };
            existing.primary_text = String(raw.primary_text ?? existing.primary_text);
            existing.reading_text = (raw.reading_text as string | null) ?? existing.reading_text;
            existing.meaning_vi = String(raw.meaning_vi ?? existing.meaning_vi);
            existing.version += 1;
            existing.updated_at = now;
            revisions.get(existing.id)?.unshift({ version: existing.version, action: "import_update", reason: null, snapshot: { ...existing }, created_at: now });
            // ensure previous snapshot exists
            if (!revisions.get(existing.id)?.some((rv) => rv.version === prev.version)) {
              revisions.get(existing.id)?.push({ version: prev.version, action: "create", reason: null, snapshot: prev, created_at: now });
            }
            batch.updated_count++;
            batch.items.push({ row_number: Number(raw.row_number ?? 0), sheet_name: null, item_code: existing.code, action: "updated", target_item_id: existing.id, previous_version: prev.version, resulting_version: existing.version, column_name: null, error_message_vi: null, guidance_vi: null });
            continue;
          }
          code = `${code}-2`;
        }
        const created: ItemRow = {
          id: randomUUID(),
          item_type: batch.entity_type,
          code,
          secondary_code: (raw.secondary_code as string | null) ?? null,
          level: String(raw.level ?? "N5"),
          topic: String(raw.topic ?? "Giao tiếp"),
          subtype: (raw.subtype as string | null) ?? null,
          primary_text: String(raw.primary_text ?? ""),
          reading_text: (raw.reading_text as string | null) ?? null,
          meaning_vi: String(raw.meaning_vi ?? ""),
          search_text: String(raw.search_text ?? ""),
          data: (raw.data as Record<string, unknown>) ?? {},
          audio_asset_id: (raw.audio_asset_id as string | null) ?? null,
          image_asset_id: (raw.image_asset_id as string | null) ?? null,
          source: String(raw.source ?? "Tự biên soạn cho Hanami"),
          rights_status: "pending_editor_review",
          status: "draft",
          version: 1,
          content_hash: String(raw.content_hash ?? "0".repeat(64)),
          created_by: actor.id,
          updated_by: actor.id,
          last_import_batch_id: batch.id,
          created_at: now,
          updated_at: now,
          archived_at: null,
        };
        items.set(created.id, created);
        revisions.set(created.id, [{ version: 1, action: "import_create", reason: null, snapshot: { ...created }, created_at: now }]);
        batch.created_count++;
        batch.items.push({ row_number: Number(raw.row_number ?? 0), sheet_name: null, item_code: created.code, action: "created", target_item_id: created.id, previous_version: null, resulting_version: 1, column_name: null, error_message_vi: null, guidance_vi: null });
      }
      batch.chunks.push(chunkIndex);
      if (p.is_final_chunk !== false) {
        batch.status = batch.error_count > 0 ? "partial" : "completed";
        batch.completed_at = now;
      }
      send({
        replayed: false,
        batch_id: batch.id,
        batch_code: batch.batch_code,
        status: batch.status,
        total_rows: batch.total_rows,
        created_count: batch.created_count,
        updated_count: batch.updated_count,
        skipped_count: batch.skipped_count,
        error_count: batch.error_count,
        duration_ms: batch.duration_ms,
      });
      return true;
    }

    if (rpcName === "commit_lesson_import_batch") {
      const p = input.payload as { idempotency_key: string; file_name: string; lessons: { id: string; revision: number }[] };
      const existing = [...batches.values()].find((b) => b.idempotency_key === p.idempotency_key);
      if (existing) {
        send({ replayed: true, batch_id: existing.id, batch_code: existing.batch_code, status: existing.status, total_rows: existing.total_rows, created_count: existing.created_count, updated_count: 0, skipped_count: 0, error_count: 0, duration_ms: existing.duration_ms });
        return true;
      }
      const now = new Date().toISOString();
      const batch: BatchRow = {
        id: randomUUID(),
        batch_code: `IMP-${randomUUID().replace(/-/g, "").slice(0, 8).toUpperCase()}`,
        idempotency_key: p.idempotency_key,
        actor_id: actor.id,
        actor_label: actor.email.split("@")[0],
        entity_type: "lesson",
        source_format: "json",
        file_name: p.file_name,
        sheet_name: null,
        duplicate_strategy: "skip",
        status: "completed",
        total_rows: p.lessons.length,
        created_count: p.lessons.length,
        updated_count: 0,
        skipped_count: 0,
        error_count: 0,
        duration_ms: 15,
        chunks: [0],
        undone_at: null,
        undo_reason: null,
        created_at: now,
        completed_at: now,
        items: p.lessons.map((l) => ({ row_number: 1, sheet_name: "BaiHoc", item_code: l.id, action: "created", target_item_id: null, previous_version: null, resulting_version: l.revision, column_name: null, error_message_vi: null, guidance_vi: null })),
      };
      batches.set(batch.id, batch);
      send({ replayed: false, batch_id: batch.id, batch_code: batch.batch_code, status: "completed", total_rows: batch.total_rows, created_count: batch.created_count, updated_count: 0, skipped_count: 0, error_count: 0, duration_ms: 15 });
      return true;
    }

    if (rpcName === "stop_content_import") {
      const batch = batches.get(String(input.p_batch_id));
      if (!isAdmin || batch?.status !== "processing") send({ message: "BATCH_CLOSED" }, 409);
      else {
        batch.status = "partial";
        batch.completed_at = new Date().toISOString();
        send({ status: batch.status });
      }
      return true;
    }

    if (rpcName === "list_import_batches") {
      const f = (input.filters ?? {}) as Record<string, unknown>;
      const list = [...batches.values()]
        .filter((b) => (!f.entity_type || b.entity_type === f.entity_type) && (!f.status || b.status === f.status))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      send({ items: list, total: list.length, page: 1, page_size: 20 });
      return true;
    }

    if (rpcName === "get_import_batch") {
      const b = batches.get(String(input.p_batch_id));
      send(b ? { batch: b, items: b.items } : null);
      return true;
    }

    if (rpcName === "preview_undo_import_batch") {
      const b = batches.get(String(input.p_batch_id));
      if (!b) {
        send(null);
        return true;
      }
      if (b.status === "undone" || b.entity_type === "lesson") {
        send({ can_undo: false, will_archive: 0, will_restore: 0, blockers: [{ code: b.batch_code, reason_vi: "Không thể hoàn tác." }] });
        return true;
      }
      let will_archive = 0;
      let will_restore = 0;
      const blockers: { code: string; reason_vi: string }[] = [];
      for (const bi of b.items.filter((i) => i.action === "created" || i.action === "updated")) {
        const it = bi.target_item_id ? items.get(bi.target_item_id) : undefined;
        if (!it) continue;
        if (it.status === "published") blockers.push({ code: it.code, reason_vi: "Đã xuất bản" });
        else if (hasLink(it.id)) blockers.push({ code: it.code, reason_vi: "Đang liên kết bài học" });
        else if (it.version !== bi.resulting_version) blockers.push({ code: it.code, reason_vi: "Đã bị chỉnh sửa sau lần nhập" });
        else if (bi.action === "created") will_archive++;
        else will_restore++;
      }
      send({ can_undo: blockers.length === 0 && will_archive + will_restore > 0, will_archive, will_restore, blockers });
      return true;
    }

    if (rpcName === "undo_import_batch") {
      if (!isAdmin) {
        send({ code: "42501", message: "admin only" }, 403);
        return true;
      }
      const b = batches.get(String(input.p_batch_id));
      if (!b || b.status === "undone") {
        send({ message: "UNDO_BLOCKED Không thể hoàn tác" }, 400);
        return true;
      }
      let archived_count = 0;
      let restored_count = 0;
      for (const bi of b.items) {
        const it = bi.target_item_id ? items.get(bi.target_item_id) : undefined;
        if (!it) continue;
        if (hasLink(it.id)) {
          send({ message: "UNDO_BLOCKED Học liệu đang liên kết bài học" }, 400);
          return true;
        }
        if (bi.action === "created") {
          it.status = "archived";
          it.archived_at = new Date().toISOString();
          it.version++;
          archived_count++;
        } else if (bi.action === "updated") {
          const prev = revisions.get(it.id)?.find((rv) => rv.version === bi.previous_version)?.snapshot;
          if (prev) {
            items.set(it.id, { ...prev, version: it.version + 1 });
          }
          restored_count++;
        }
      }
      b.status = "undone";
      b.undone_at = new Date().toISOString();
      b.undo_reason = String(input.p_reason ?? "");
      send({ batch_code: b.batch_code, archived_count, restored_count });
      return true;
    }

    if (rpcName === "sync_lesson_content_links") {
      const revId = String(input.p_revision_id);
      const rev = getRevisions().find((r) => r.id === revId);
      if (rev && (rev.published_at || rev.withdrawn_at)) {
        send({ message: "IMMUTABLE_REVISION" }, 400);
        return true;
      }
      const arr = ((input.p_links as { item_id: string; sort_order: number }[]) ?? []).filter((l) => items.has(l.item_id)).map((l) => ({
        item_id: l.item_id,
        sort_order: l.sort_order,
        linked_version: items.get(l.item_id)!.version,
      }));
      links.set(revId, arr);
      send({ linked_count: arr.length });
      return true;
    }

    if (rpcName === "list_mapping_presets") {
      const t = String(input.p_entity_type ?? "");
      send([...presets.values()].filter((p) => !t || p.entity_type === t));
      return true;
    }

    if (rpcName === "save_mapping_preset") {
      const p = input.payload as { name: string; entity_type: string; mapping: Record<string, string>; defaults: Record<string, string> };
      const row = { id: randomUUID(), ...p, updated_at: new Date().toISOString() };
      presets.set(`${p.entity_type}:${p.name}`, row);
      send(row);
      return true;
    }

    if (rpcName === "match_unlinked_assets") {
      const assets = getAssets();
      const matches = [];
      const suggestions = [];
      for (const i of items.values()) {
        if (i.status === "archived") continue;
        if (i.audio_asset_id && assets.some((a) => a.bucket === "lesson-audio" && a.name === i.audio_asset_id)) {
          matches.push({ item_id: i.id, item_type: i.item_type, code: i.code, primary_text: i.primary_text, asset_name: i.audio_asset_id, bucket: "lesson-audio", match_kind: "declared" });
        }
        for (const a of assets) {
          const stem = a.name.replace(/\.[^.]+$/, "").toLowerCase();
          if (stem === i.code.toLowerCase() && i.audio_asset_id !== a.name && a.bucket === "lesson-audio") {
            suggestions.push({ item_id: i.id, item_type: i.item_type, code: i.code, primary_text: i.primary_text, asset_name: a.name, bucket: a.bucket, match_kind: "code_stem" });
          }
        }
      }
      const orphans = assets.filter((a) => ![...items.values()].some((i) => i.audio_asset_id === a.name || i.image_asset_id === a.name));
      send({ matches, suggestions, orphans });
      return true;
    }

    if (rpcName === "link_assets_to_content") {
      const p = input.payload as { links: { item_id: string; bucket: string; asset_name: string }[] };
      const assets = getAssets();
      let linked = 0;
      const errors = [];
      for (const l of p.links ?? []) {
        const it = items.get(l.item_id);
        if (!it || !assets.some((a) => a.bucket === l.bucket && a.name === l.asset_name)) {
          errors.push({ asset_name: l.asset_name, reason_vi: "Tệp chưa tồn tại trên Storage." });
          continue;
        }
        if (l.bucket === "lesson-audio") it.audio_asset_id = l.asset_name;
        else it.image_asset_id = l.asset_name;
        it.version++;
        linked++;
      }
      send({ linked, errors });
      return true;
    }

    return false;
  }

  return { handle, items, batches, links };
}
