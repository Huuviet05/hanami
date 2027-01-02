import type { n3Store } from "./n3-store";
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import lesson from "../../seed/LES-N5-001.json" with { type: "json" };
import { pickNextAction } from "../../src/features/dashboard/today-model";
import { computeWeightedAccuracy } from "../../src/features/analytics/model";
import { sanitizeMeta } from "../../src/features/monitoring/sanitize";
import { book } from "./study";
import { cardFixture } from "./cards";
import { quizFixture } from "./quiz";
import { createContentLibraryStore } from "./content-library-store";
import { mockCatalog } from "./share";
import { libraryFixture } from "./library";
import { courseStore } from "./course-progress";
import { grammarStore } from "./grammar-progress";

// Local PostgREST stand-in for browser tests. Firebase sign-in uses the official Auth Emulator.
export function fixture(live?: (payload: unknown, rpc:string, token?:string) => Promise<unknown>) {
  const library = libraryFixture();
  const sharing = mockCatalog(library);
  let courseProgress = courseStore();
  let grammarProgress = grammarStore();
  const user = { id: randomUUID(), email: "test@example.invalid" };
  const otherUser = { id: randomUUID(), email: "other@example.invalid" };
  const state = {
    n3: null as ReturnType<typeof n3Store> | null,
    course: [] as (typeof lesson)[],
    cards: cardFixture(),
    cardsOther: cardFixture(),
    quiz: quizFixture(),
    active: false,
    lastFirebaseUid: "",
    activeOther: false,
    role: "learner",
    profile: null as null | Record<string, unknown>,
    otherProfile: { target_level: "N5", daily_minutes: 15, timezone: "Asia/Ho_Chi_Minh" } as Record<string, unknown>,
    submitted: false,
    draftId: randomUUID(),
    published: false,
    attemptId: randomUUID(),
    graded: false,
    progress: {
      step: 0,
      positions: {} as Record<string, number>,
      version: 0,
      opened: null as string | null,
      seen: [] as string[],
    },
    removed: false,
    reports: 0,
    pulses: 0,
    savedSenseIds: new Set<string>(),
    wordSetIsolation: false,
    useUnifiedLessonQuiz: false,
    // P0/E fixture state
    dueReviewCount: 0,
    deletedEmails: new Set<string>(),
    contentReports: [] as {
      id: string;
      report_code: string;
      content_type: string;
      content_id: string;
      lesson_id: string | null;
      lesson_title: string | null;
      lesson_revision_id: string | null;
      question_revision_id: string | null;
      content_version: number;
      reason: string;
      description: string | null;
      status: "open" | "triaged" | "resolved" | "dismissed";
      category: string | null;
      resolution_note: string | null;
      handled_at: string | null;
      created_at: string;
    }[],
    auditLog: [] as {
      id: string;
      target_type: string;
      target_id: string;
      lesson_id: string | null;
      revision: number | null;
      action: string;
      reason: string | null;
      occurred_at: string;
      has_actor: boolean;
    }[],
    revisions: [
      {
        id: "",
        lesson_id: lesson.id,
        revision: lesson.revision,
        body: lesson,
        author_id: user.id,
        published_at: null as string | null,
        approved_by: null as string | null,
        withdrawn_at: null as string | null,
        withdrawal_mode: null as string | null,
        withdrawal_reason: null as string | null,
        edit_version: 1,
        updated_at: new Date().toISOString(),
      },
    ],
    assets: [] as {
      bucket: "lesson-audio" | "lesson-media";
      name: string;
      mimetype: string;
      size: number;
      created_at: string;
    }[],
    opsCounters: new Map<string, { category: string; total: number; errors: number }>(),
    opsIncidents: [] as {
      incident_code: string;
      category: string;
      operation: string;
      severity: string;
      http_status: number | null;
      error_code: string | null;
      safe_meta: Record<string, unknown>;
      occurred_at: string;
      acknowledged_at: string | null;
    }[],
    deletionRequests: new Map<string, { request_id: string; tracking_code: string; email: string; status: string }>(),
    simulateQuizSubmit503: false,
    analyticsFixture: null as null | Record<string, unknown>,
  };
  state.revisions[0]!.id = state.draftId;

  const isStaff = (actorId: string) =>
    actorId === user.id && (state.role === "editor" || state.role === "admin");
  const isAdmin = (actorId: string) => actorId === user.id && state.role === "admin";
  const contentStore = createContentLibraryStore(() => state.assets, () => state.revisions);

  const libraryParts=new Map<string,Buffer>();
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://127.0.0.1:3211");
    const path = url.pathname;
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    const bodyBufs: Buffer[] = [];
    for await (const chunk of req) bodyBufs.push(Buffer.from(chunk));
    const rawBuf = Buffer.concat(bodyBufs);
    const isJsonContent = String(req.headers["content-type"] ?? "").includes("application/json");
    const text = isJsonContent || !path.startsWith("/storage/v1/object/") ? rawBuf.toString("utf8") : "";
    const input = text ? JSON.parse(text) : {};

    if (live && ["/rest/v1/rpc/live_quiz","/rest/v1/rpc/quiz_wardrobe","/rest/v1/rpc/quiz_journal","/rest/v1/rpc/quiz_studio","/rest/v1/rpc/quiz_assignment"].includes(path)) {
      return send(await live(input.payload,path.split("/").at(-1)!,String(req.headers["x-hanami-session"]??"")));
    }

    // Issuer-authenticated system RPCs (no Hanami user session required).
    if (path === "/rest/v1/rpc/log_ops_event" && input.payload?.issuer === "b".repeat(64)) {
      const p = input.payload;
      const cat = String(p.category ?? "sync");
      const ok = Boolean(p.ok);
      const sev = String(p.severity ?? (ok ? "info" : "error"));
      const cur = state.opsCounters.get(cat) ?? { category: cat, total: 0, errors: 0 };
      cur.total += 1;
      if (!ok) cur.errors += 1;
      state.opsCounters.set(cat, cur);
      let incident_code: string | null = null;
      if (!ok || ["warn", "error", "critical"].includes(sev)) {
        incident_code = "INC-" + randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
        state.opsIncidents.unshift({
          incident_code,
          category: cat,
          operation: String(p.operation ?? ""),
          severity: sev,
          http_status: typeof p.http_status === "number" ? p.http_status : null,
          error_code: p.error_code ? String(p.error_code) : null,
          safe_meta: sanitizeMeta(p.safe_meta as Record<string, unknown>),
          occurred_at: new Date().toISOString(),
          acknowledged_at: null,
        });
      }
      return send({ logged: true, incident_code });
    }
    if (path === "/rest/v1/rpc/execute_account_purge" && input.issuer === "b".repeat(64)) {
      const rec = state.deletionRequests.get(String(input.request_id));
      if (!rec) return send({ code: "P0002" }, 404);
      rec.status = "db_purged";
      state.deletedEmails.add(rec.email.toLowerCase());
      state.profile = null;
      state.active = false;
      state.pulses = 0;
      state.progress = { step: 0, positions: {}, version: 0, opened: null, seen: [] };
      return send({
        request_id: rec.request_id,
        tracking_code: rec.tracking_code,
        status: rec.status,
        supabase_purged_at: new Date().toISOString(),
        firebase_deleted_at: null,
        completed_at: null,
      });
    }
    if (path === "/rest/v1/rpc/mark_deletion_step" && input.issuer === "b".repeat(64)) {
      const rec = state.deletionRequests.get(String(input.request_id));
      if (!rec) return send({ code: "P0002" }, 404);
      if (input.step_name === "firebase_deleted") rec.status = "completed";
      if (input.step_name === "failed") rec.status = "failed";
      return send({
        request_id: rec.request_id,
        tracking_code: rec.tracking_code,
        status: rec.status,
      });
    }

    if (path === "/rest/v1/rpc/issue_session" && input.subject && input.issuer === "b".repeat(64)) {
      state.lastFirebaseUid = String(input.subject);
      const addr = String(input.address ?? "").toLowerCase();
      if (state.deletedEmails.has(addr)) {
        return send({ message: "ACCOUNT_DELETED" }, 400);
      }
      if (addr === user.email) {
        state.active = true;
        return send("c".repeat(64));
      }
      if (addr === otherUser.email) {
        state.activeOther = true;
        return send("d".repeat(64));
      }
    }
    if (path === "/rest/v1/rpc/read_share") return send(sharing.read(input.payload));
    const token = req.headers["x-hanami-session"];
    const actor =
      state.active && token === "c".repeat(64)
        ? user
        : state.activeOther && token === "d".repeat(64)
          ? otherUser
          : null;
    if (!actor) return send(null);
    if (path === "/rest/v1/rpc/n3_timed") return send((input.payload.mode==="exam"
      ? state.n3?.exam(input.payload) : state.n3?.coach(input.payload)) ?? {error:"denied"});
    if (path === "/rest/v1/rpc/n3_exam" && input.payload.op === "gate") return send({ active: null });
    if (path === "/rest/v1/rpc/n3_exam") return send(state.n3?.exam(input.payload) ?? {error:"denied"});
    if (path === "/rest/v1/rpc/n3_planner") return send(state.n3?.planner(input.payload) ?? {error:"denied"});
    if (path === "/rest/v1/rpc/n3_coach") return send(state.n3?.coach(input.payload) ?? {error:"denied"});
    if (path === "/rest/v1/rpc/n3_review") return send(state.n3?.review(input.payload) ?? {error:"denied"});
    if (path === "/rest/v1/rpc/n3_progress") return send(state.n3?.progress(actor.id, input.payload) ?? { error: "denied" });
    if (path.startsWith("/storage/v1/object/authenticated/n3-sessions/") ||
        path.startsWith("/storage/v1/object/authenticated/n3-solutions/") ||
        path.startsWith("/storage/v1/object/authenticated/n3-errata/")) {
      const bytes = state.n3?.object(path.split("/").at(-1)!, req.headers["x-hanami-n3"], path.includes("/n3-errata/"));
      if (!bytes) return send(null, 403);
      res.writeHead(200, { "content-type": "application/octet-stream" });
      return res.end(bytes);
    }
    if (path === "/rest/v1/rpc/sync_course_progress") return send(courseProgress(actor.id, input.payload));
    if (path === "/rest/v1/rpc/sync_grammar_progress") return send(grammarProgress(actor.id, input.payload as Record<string, unknown>));
    const activeProfile = actor.id === user.id ? state.profile : state.otherProfile;
    if (path === "/rest/v1/rpc/manage_library") return send(sharing.owner(input.payload));
    if (path === "/rest/v1/rpc/library_action") return send(library(input.payload));
    const tz = String(activeProfile?.timezone ?? "Asia/Ho_Chi_Minh");

    if (path === "/rest/v1/rpc/request_account_deletion" && input.issuer === "b".repeat(64)) {
      const request_id = randomUUID();
      const tracking_code = "DEL-" + randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
      state.deletionRequests.set(request_id, {
        request_id,
        tracking_code,
        email: actor.email,
        status: "sessions_revoked",
      });
      state.deletedEmails.add(actor.email.toLowerCase());
      return send({
        request_id,
        tracking_code,
        firebase_uid: "demo-uid",
        status: "sessions_revoked",
      });
    }

    if (path === "/rest/v1/rpc/today_dashboard") {
      const targetLevel = String(activeProfile?.target_level ?? "N5");
      const targetJlpt = targetLevel === "beginner" ? "N5" : targetLevel;
      const dailyMinutes = Number(activeProfile?.daily_minutes ?? 15);
      const qData = state.cards.rpc("/rest/v1/rpc/review_queue", {} as never) as {
        total?: number;
        new?: number;
        used?: number;
        limit?: number;
        next?: string | null;
      };
      const dueReview = actor.id === user.id ? state.dueReviewCount : 0;
      const newAvail = Math.max(0, Number(qData?.new ?? 0));
      const allMis = [...state.quiz.mistakes.values()].filter((m) => m.owner_id === actor.id);
      const needsReview = allMis.filter((m) => m.status === "needs_review").length;
      const consolidating = allMis.filter((m) => m.status === "consolidating").length;
      const resolved = allMis.filter((m) => m.status === "resolved").length;
      const hasPublishedInTarget = state.published && targetJlpt === "N5";
      const openLesson =
        hasPublishedInTarget && state.progress.version > 0 && !state.graded
          ? {
              lesson_id: "TEST",
              title: "Bài kiểm thử",
              level: "N5",
              attempt_id: state.attemptId,
              step: state.progress.step,
              revision: 1,
            }
          : null;
      const nextLesson =
        hasPublishedInTarget && !openLesson && !state.graded
          ? { lesson_id: "TEST", title: "Bài kiểm thử", level: "N5", revision: 1, topic: "Ăn uống" }
          : null;
      const items = hasPublishedInTarget
        ? [
            {
              lesson_id: "TEST",
              title: "Bài kiểm thử",
              level: "N5",
              topic: "Ăn uống",
              revision: 1,
              active_attempt_id: openLesson ? state.attemptId : null,
              active_step: openLesson ? state.progress.step : null,
              completed: state.graded,
            },
          ]
        : [];
      const wholeMinutes = Math.floor(state.pulses / 60);
      const goalPercent = dailyMinutes > 0 ? Math.round((state.pulses / (dailyMinutes * 60)) * 100) : 0;
      const todayIso = "2026-12-26";
      const weekDays = Array.from({ length: 7 }, (_, i) => {
        const dt = new Date(todayIso + "T12:00:00Z");
        dt.setUTCDate(dt.getUTCDate() - (6 - i));
        const secs = i === 6 ? state.pulses : 0;
        return {
          day: dt.toISOString().slice(0, 10),
          seconds: secs,
          minutes: Math.round((secs / 60) * 10) / 10,
        };
      });
      const nextAction = pickNextAction({
        dueReview,
        needsReviewMistakes: needsReview,
        openLesson,
        nextLesson,
        targetJlpt,
        newAvailable: newAvail,
      });
      return send({
        profile: {
          target_level: targetLevel,
          target_jlpt: targetJlpt,
          daily_minutes: dailyMinutes,
          timezone: tz,
          daily_new_limit: Number(qData?.limit ?? 10),
        },
        study: {
          today_seconds: state.pulses,
          today_minutes: Math.round((state.pulses / 60) * 10) / 10,
          today_whole_minutes: wholeMinutes,
          daily_goal_minutes: dailyMinutes,
          goal_percent: goalPercent,
          over_goal_minutes: Math.max(0, wholeMinutes - dailyMinutes),
          streak_days: state.pulses > 0 ? 1 : 0,
          week_days: weekDays,
        },
        cards: {
          due_review: dueReview,
          new_available: newAvail,
          new_used_today: Number(qData?.used ?? 0),
          daily_new_limit: Number(qData?.limit ?? 10),
          total_queue: dueReview + newAvail,
          next_due_at: qData?.next ?? null,
        },
        mistakes: { needs_review: needsReview, consolidating, resolved },
        bank: {
          total_questions: state.published ? 7 : 0,
          n5_questions: state.published ? 7 : 0,
        },
        lessons: {
          target: targetJlpt,
          published_in_target: items.length,
          completed_in_target: items.filter((i) => i.completed).length,
          open_lesson: openLesson,
          next_lesson: nextLesson,
          items,
          outside_open: [],
        },
        open_quizzes: [...state.quiz.attempts.values()]
          .filter((a) => a.owner_id === actor.id && a.mode !== "lesson" && !a.submitted_at)
          .map((a) => ({
            id: a.id,
            mode: a.mode,
            started_at: a.started_at,
            total: a.items.length,
            answered: a.items.filter((it) => it.selected_option_id !== null).length,
          })),
        recent_activity: [],
        next_action: nextAction,
      });
    }

    if (path === "/rest/v1/rpc/skill_analytics") {
      if (state.analyticsFixture && actor.id === user.id) {
        const p = (input.payload ?? {}) as Record<string, unknown>;
        const base = state.analyticsFixture as {
          by_skill: { skill: string; correct: number; wrong: number; blank: number; total: number; percent: number | null }[];
          by_topic: { topic: string; correct: number; total: number; percent: number | null }[];
          by_mode: { mode: string; correct: number; total: number; percent: number | null }[];
          cohorts: Record<string, number>;
          trend_days: { day: string; correct: number; total: number; percent: number | null }[];
          flashcards: { reviews_in_range: number; remembered_in_range: number; retention_percent: number | null };
          study_seconds: number;
          available_filters: { skills: string[]; topics: string[] };
        };
        const filterSkill = p.skill ? String(p.skill) : null;
        const filterMode = p.mode ? String(p.mode) : null;
        const matchedSkills = base.by_skill.filter((s) => !filterSkill || s.skill === filterSkill);
        const includeRetry = Boolean(p.include_retry);
        const summary =
          filterMode === "kana"
            ? { correct: 0, total: 0, wrong: 0, blank: 0, percent: null }
            : (() => {
                const w = computeWeightedAccuracy(matchedSkills);
                const wrong = matchedSkills.reduce((a, s) => a + s.wrong, 0);
                const blank = matchedSkills.reduce((a, s) => a + s.blank, 0);
                return {
                  correct: w.correct + (includeRetry && !filterSkill ? 1 : 0),
                  total: w.total + (includeRetry && !filterSkill ? 1 : 0),
                  wrong,
                  blank,
                  percent:
                    w.total + (includeRetry && !filterSkill ? 1 : 0) > 0
                      ? Math.round(
                          ((w.correct + (includeRetry && !filterSkill ? 1 : 0)) * 1000) /
                            (w.total + (includeRetry && !filterSkill ? 1 : 0)),
                        ) / 10
                      : null,
                };
              })();
        return send({
          timezone: tz,
          filters: {
            days: p.days ? Number(p.days) : null,
            skill: filterSkill,
            topic: p.topic ? String(p.topic) : null,
            mode: filterMode,
            include_retry: includeRetry,
            include_hinted: Boolean(p.include_hinted),
          },
          available_filters: base.available_filters,
          summary,
          cohorts: base.cohorts,
          by_skill: filterMode === "kana" ? [] : matchedSkills,
          by_topic: filterMode === "kana" ? [] : base.by_topic,
          by_mode: filterMode === "kana" ? [] : base.by_mode,
          trend_days: filterMode === "kana" ? [] : base.trend_days,
          flashcards: base.flashcards,
          study_seconds: base.study_seconds,
        });
      }
      return send({
        timezone: tz,
        filters: {
          days: input.payload?.days ? Number(input.payload.days) : null,
          skill: null,
          topic: null,
          mode: null,
          include_retry: false,
          include_hinted: false,
        },
        available_filters: { skills: [], topics: [] },
        summary: { total: 0, correct: 0, wrong: 0, blank: 0, percent: null },
        cohorts: {
          first_attempt_items: 0,
          retry_items: 0,
          hinted_items: 0,
          excluded_technical: 0,
          excluded_cancelled: 0,
        },
        by_skill: [],
        by_topic: [],
        by_mode: [],
        trend_days: [],
        flashcards: { reviews_in_range: 0, remembered_in_range: 0, retention_percent: null },
        study_seconds: state.pulses,
      });
    }

    if (path === "/rest/v1/rpc/submit_content_report") {
      const p = input.payload ?? {};
      const existing = state.contentReports.find(
        (r) =>
          r.content_type === p.content_type &&
          r.content_id === p.content_id &&
          r.reason === p.reason &&
          r.status === "open",
      );
      if (existing) {
        return send({
          id: existing.id,
          report_code: existing.report_code,
          status: existing.status,
          duplicate: true,
        });
      }
      const id = randomUUID();
      const report_code = "RP-" + randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
      state.contentReports.unshift({
        id,
        report_code,
        content_type: String(p.content_type),
        content_id: String(p.content_id),
        lesson_id: p.lesson_id ? String(p.lesson_id) : null,
        lesson_title: p.lesson_id ? lesson.title_vi : null,
        lesson_revision_id: p.lesson_revision_id ? String(p.lesson_revision_id) : state.draftId,
        question_revision_id: p.question_revision_id ? String(p.question_revision_id) : null,
        content_version: Number(p.content_version ?? 1),
        reason: String(p.reason),
        description: p.description ? String(p.description) : null,
        status: "open",
        category: null,
        resolution_note: null,
        handled_at: null,
        created_at: new Date().toISOString(),
      });
      return send({ id, report_code, status: "open", content_version: Number(p.content_version ?? 1), duplicate: false });
    }
    if (path === "/rest/v1/rpc/list_content_reports") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      const p = input.payload ?? {};
      const items = state.contentReports.filter(
        (r) =>
          (!p.status || r.status === p.status) &&
          (!p.reason || r.reason === p.reason) &&
          (!p.content_type || r.content_type === p.content_type),
      );
      return send({
        total: items.length,
        counts: {
          open: state.contentReports.filter((r) => r.status === "open").length,
          triaged: state.contentReports.filter((r) => r.status === "triaged").length,
          resolved: state.contentReports.filter((r) => r.status === "resolved").length,
          dismissed: state.contentReports.filter((r) => r.status === "dismissed").length,
        },
        items,
      });
    }
    if (path === "/rest/v1/rpc/resolve_content_report") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      const p = input.payload ?? {};
      const item = state.contentReports.find((r) => r.id === p.id);
      if (!item) return send({ code: "P0002" }, 404);
      item.status = p.status;
      if (p.category) item.category = String(p.category);
      item.resolution_note = p.resolution_note ? String(p.resolution_note) : null;
      item.handled_at = new Date().toISOString();
      return send({
        id: item.id,
        report_code: item.report_code,
        status: item.status,
        category: item.category,
        resolution_note: item.resolution_note,
        handled_at: item.handled_at,
      });
    }
    if (path === "/rest/v1/rpc/create_correction_draft") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      const src = state.revisions.find((r) => r.id === input.revision_id);
      if (!src) return send({ code: "P0002" }, 404);
      const nextRev = Math.max(...state.revisions.map((r) => r.revision)) + 1;
      const newId = randomUUID();
      state.revisions.unshift({
        id: newId,
        lesson_id: src.lesson_id,
        revision: nextRev,
        body: { ...src.body, revision: nextRev },
        author_id: actor.id,
        published_at: null,
        approved_by: null,
        withdrawn_at: null,
        withdrawal_mode: null,
        withdrawal_reason: null,
        edit_version: 1,
        updated_at: new Date().toISOString(),
      });
      state.auditLog.unshift({
        id: randomUUID(),
        target_type: "lesson_revision",
        target_id: newId,
        lesson_id: src.lesson_id,
        revision: nextRev,
        action: "create_correction",
        reason: String(input.reason ?? ""),
        occurred_at: new Date().toISOString(),
        has_actor: true,
      });
      return send({ id: newId, lesson_id: src.lesson_id, revision: nextRev });
    }
    if (path === "/rest/v1/rpc/withdraw_lesson_revision") {
      if (!isAdmin(actor.id)) return send({ code: "42501" }, 403);
      const p = input.payload ?? {};
      const target = state.revisions.find((r) => r.id === p.revision_id);
      if (!target) return send({ code: "P0002" }, 404);
      target.withdrawn_at = new Date().toISOString();
      target.withdrawal_mode = String(p.mode ?? "hide");
      target.withdrawal_reason = String(p.reason ?? "");
      state.auditLog.unshift({
        id: randomUUID(),
        target_type: "lesson_revision",
        target_id: target.id,
        lesson_id: target.lesson_id,
        revision: target.revision,
        action: target.withdrawal_mode,
        reason: target.withdrawal_reason,
        occurred_at: target.withdrawn_at,
        has_actor: true,
      });
      return send({ revision_id: target.id, mode: target.withdrawal_mode, withdrawn: true });
    }
    if (path === "/rest/v1/rpc/content_audit_history") {
      if (!isStaff(actor.id)) return send([]);
      const code = input.lesson_code ? String(input.lesson_code) : null;
      return send(state.auditLog.filter((l) => !code || l.lesson_id === code));
    }
    if (path === "/rest/v1/rpc/ops_health_summary") {
      if (!isStaff(actor.id)) return send(null, 403);
      const rates = [...state.opsCounters.values()].map((c) => ({
        ...c,
        error_rate: Math.round((c.errors * 1000) / Math.max(1, c.total)) / 10,
      }));
      const alerts = rates
        .filter((r) => r.errors >= 1 && (r.errors / Math.max(1, r.total) >= 0.05 || r.errors >= 5))
        .map((r) => ({
          ...r,
          level: r.errors / Math.max(1, r.total) >= 0.2 ? "critical" : "warn",
        }));
      return send({
        window_hours: Number(input.hours ?? 24),
        rates,
        alerts,
        recent_incidents: state.opsIncidents.slice(0, 50),
      });
    }
    if (path === "/rest/v1/rpc/backup_health") {
      if (!isStaff(actor.id)) return send(null, 403);
      return send({
        last_success_at: null,
        last_success_checksum: null,
        last_verified_at: null,
        last_failure_at: null,
        stale: true,
        pending_deletions: [...state.deletionRequests.values()].filter((r) => r.status !== "completed").length,
        recent_runs: [],
      });
    }

    if (path === "/rest/v1/rpc/grade_attempt" && state.simulateQuizSubmit503) {
      return send({ code: "53000", message: "Simulated DB failure" }, 503);
    }

    if (path === "/rest/v1/rpc/retry_lesson") {
      state.progress.step = 3;
      state.progress.positions = {};
    }
    const quizRes = state.quiz.rpc(path, actor.id, input, {
      published: state.published,
      timezone: tz,
      savedSenseIds: state.savedSenseIds,
    });
    if (quizRes) return send(quizRes.body, quizRes.status);

    if (path === "/rest/v1/rpc/save_note" && input.payload?.content_item) {
      const savedRes = contentStore.saveSharedNote(actor.id, input.payload as Record<string, unknown>);
      if (state.wordSetIsolation && savedRes.status === 200 && !savedRes.body.duplicate) {
        const ci = contentStore.items.get(String(input.payload.content_item));
        const target = actor.id === user.id ? state.cards : state.cardsOther;
        if (ci && savedRes.body.id) target.addShared?.(savedRes.body.id, {
          surface: ci.primary_text,
          reading: ci.reading_text ?? "",
          gloss: ci.meaning_vi,
          examples: ci.data.example_ja ? [{ ja: String(ci.data.example_ja), vi: String(ci.data.example_vi ?? "") }] : [],
          directions: Array.isArray(input.payload.directions) ? input.payload.directions.map(String) : ["ja"],
        });
      }
      return send(savedRes.body, savedRes.status);
    }
    if (path === "/rest/v1/rpc/save_note" && input.payload?.sense) {
      state.savedSenseIds.add(String(input.payload.sense));
    }
    const actorCards = actor.id === user.id ? state.cards : state.cardsOther;
    const cards = actorCards.rpc(path, input.payload);
    if (cards) return send(cards);
    if (path === "/rest/v1/rpc/current_account")
      return send({ ...actor, role: actor.id === user.id ? state.role : "learner" });
    if (path === "/rest/v1/rpc/end_session") {
      if (actor.id === user.id) state.active = false;
      else state.activeOther = false;
      return send(null, 204);
    }
    if (path === "/rest/v1/profiles") {
      if (req.method === "PATCH") {
        if (actor.id === user.id) state.profile = { ...state.profile, ...input };
        else state.otherProfile = { ...state.otherProfile, ...input };
      }
      if (req.method === "POST") {
        if (actor.id === user.id) state.profile = input;
        else state.otherProfile = input;
        return send({}, 201);
      }
      return send(activeProfile ? [activeProfile] : []);
    }
    if (path === "/rest/v1/rpc/today_seconds") return send(state.pulses);
    if (path === "/rest/v1/rpc/heartbeat") {
      state.pulses += input.seconds;
      return send(null, 204);
    }
    if (path === "/rest/v1/rpc/report_audio") {
      state.reports++;
      return send(null, 204);
    }
    if (state.course.length && state.published) {
      if (path === "/rest/v1/rpc/references_for_study") return send(state.course.map(d => ({
        code: d.id, title: d.title_vi, words: d.vocabulary, lines: d.dialogue, grammar: d.grammar,
      })));
      if (path === "/rest/v1/rpc/catalog") return send(state.course.map(d => ({
        lesson_id: d.id, title: d.title_vi, level: d.level, topic: d.topic, revision: d.revision,
      })));
    }
    if (path === "/rest/v1/rpc/references_for_study") return send(state.published ? [book] : []);
    if (path === "/rest/v1/rpc/save_bookmark") {
      const p = state.progress;
      if (input.expected !== p.version) return send({ message: "STALE_BOOKMARK" }, 409);
      p.step = input.step_no;
      p.positions[p.step] = input.position_no;
      if (input.sense) p.opened = input.sense;
      if (input.read_line && !p.seen.includes(input.read_line)) p.seen.push(input.read_line);
      return send(++p.version);
    }
    if (path === "/rest/v1/attempts") return send([]);
    if (path === "/rest/v1/rpc/catalog")
      return send(
        state.published
          ? [
              {
                title: "Bài kiểm thử",
                revision: 1,
                lesson_id: "TEST",
                level: "N5",
                topic: "Ăn uống",
                active: state.progress.version ? state.attemptId : null,
                step: state.progress.step,
              },
            ]
          : [],
      );
    if (path === "/rest/v1/rpc/start_lesson" && state.published) {
      if (state.useUnifiedLessonQuiz) {
        const rec = state.quiz.createLessonAttempt(actor.id, String(input.code), state.attemptId);
        return send(rec.id);
      }
      return send(state.attemptId);
    }
    if (path === "/rest/v1/rpc/read_attempt") {
      if (state.useUnifiedLessonQuiz) {
        const a = state.quiz.attempts.get(String(input.attempt_id));
        if (!a || a.owner_id !== actor.id) return send(null);
        const formatted = state.quiz.formatAttempt(a, tz);
        const history = [...state.quiz.attempts.values()]
          .filter((h) => h.owner_id === actor.id && h.mode === "lesson" && h.lesson_id === a.lesson_id && h.submitted_at)
          .sort((x, y) => (y.submitted_at ?? "").localeCompare(x.submitted_at ?? ""))
          .map((h) => ({
            id: h.id,
            revision: h.revision,
            score: (h.result?.correct as number) ?? 0,
            total: (h.result?.total as number) ?? 5,
            percent: (h.result?.percent as number | null) ?? 0,
            completed: h.completed,
            submitted_at: h.submitted_at!,
          }));
        const everCompleted = history.some((h) => h.completed);
        return send({
          lesson_id: a.lesson_id,
          ...state.progress,
          required: lesson.required_steps,
          finished: formatted.finished,
          completed: a.completed,
          ever_completed: everCompleted,
          title: lesson.title_vi,
          revision: 1,
          level: "N5",
          dialogue: book.lines,
          vocabulary: book.words,
          grammar: book.grammar,
          pass: 4,
          score: formatted.result ? (formatted.result.correct as number) : null,
          result: formatted.result,
          history,
          questions: formatted.items.map((it) => ({
            id: it.question_code,
            item_id: it.item_id,
            prompt: it.prompt,
            prompt_ja: it.prompt_ja,
            skill: it.skill,
            image_asset_id: it.image_asset_id,
            audio_asset_id: it.audio_asset_id,
            choices: it.choices,
            option_order: it.option_order,
            selected_option_id: it.selected_option_id,
            answer_sequence: it.answer_sequence,
            ...(formatted.finished
              ? {
                  answer: (it as { correct_option_id?: string }).correct_option_id,
                  note: (it as { explanation_vi?: string }).explanation_vi,
                  picked: it.selected_option_id,
                  outcome: (it as { outcome?: string }).outcome,
                  particle: (it as { particle?: unknown }).particle,
                  sense_snapshot: (it as { sense_snapshot?: unknown }).sense_snapshot,
                }
              : {}),
          })),
        });
      }
      if (input.attempt_id === state.attemptId) {
        if (state.removed) return send({ removed: true });
        return send({
          lesson_id: "TEST",
          lesson_revision_id: state.draftId,
          ...state.progress,
          required: lesson.required_steps,
          finished: state.graded,
          completed: state.graded,
          title: "Bài kiểm thử",
          revision: 1,
          level: "N5",
          dialogue: book.lines,
          vocabulary: book.words,
          grammar: book.grammar,
          pass: 1,
          score: state.graded ? 1 : null,
          questions: [
            {
              id: "q1",
              choices: { A: "Trà", B: "Nước" },
              prompt: "Chọn nước",
              ...(state.graded ? { answer: "B", picked: "B", note: "Lời giải sau khi nộp" } : {}),
            },
          ],
        });
      }
      return send(null);
    }
    if (
      path === "/rest/v1/rpc/submit_attempt" &&
      input.attempt_id === state.attemptId &&
      input.responses.q1 === "B"
    ) {
      state.graded = true;
      return send(null, 204);
    }
    if (path === "/rest/v1/lesson_revisions" && isStaff(actor.id)) {
      const idFilter = url.searchParams.get("id")?.replace(/^eq\./, "");
      if (idFilter) {
        const rev = state.revisions.find((r) => r.id === idFilter);
        return send(rev ? [rev] : []);
      }
      return send(
        state.revisions.map((r) => ({
          id: r.id,
          lesson_id: r.lesson_id,
          revision: r.revision,
          title: r.body.title_vi,
          level: r.body.level,
          published_at: r.published_at,
          withdrawn_at: r.withdrawn_at,
          withdrawal_mode: r.withdrawal_mode,
        })),
      );
    }
    if (path === "/rest/v1/rpc/review_issues") return send(["Chưa xác nhận quyền sử dụng."]);
    if (path === "/rest/v1/rpc/list_cms_revisions") {
      if (!isStaff(actor.id)) return send([]);
      return send(
        state.revisions.map((r) => {
          const b = r.body as {
            title_vi: string;
            level: string;
            topic?: string;
            rights_status: string;
            dialogue: { id: string; audio_asset_id: string | null }[];
            vocabulary: unknown[];
            grammar: unknown[];
            quiz: { questions: { audio_asset_id?: string | null; image_asset_id?: string | null }[] };
          };
          const missingAudio = b.dialogue.filter(
            (l) => !l.audio_asset_id || !state.assets.some((a) => a.bucket === "lesson-audio" && a.name === l.audio_asset_id),
          ).length;
          const issues: string[] = [];
          if (!r.published_at && !r.withdrawn_at) {
            if (b.rights_status !== "approved") issues.push("Chưa xác nhận quyền sử dụng.");
            if (missingAudio > 0) issues.push(`Thiếu âm thanh (${missingAudio} câu).`);
          }
          return {
            id: r.id,
            lesson_id: r.lesson_id,
            revision: r.revision,
            title_vi: b.title_vi,
            level: b.level,
            topic: b.topic ?? "Giao tiếp",
            rights_status: b.rights_status,
            submitted_at: r.updated_at,
            updated_at: r.updated_at,
            edit_version: r.edit_version,
            published_at: r.published_at,
            withdrawn_at: r.withdrawn_at,
            withdrawal_mode: r.withdrawal_mode,
            dialogue_count: b.dialogue.length,
            vocabulary_count: b.vocabulary.length,
            grammar_count: b.grammar.length,
            question_count: b.quiz.questions.length,
            missing_audio_count: missingAudio,
            missing_media_count: 0,
            issues,
            report_count: state.contentReports.filter(
              (cr) => cr.lesson_revision_id === r.id && ["open", "triaged"].includes(cr.status),
            ).length,
          };
        }),
      );
    }
    if (path === "/rest/v1/rpc/list_cms_assets") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      return send(state.assets);
    }
    if (["/rest/v1/rpc/create_lesson_draft", "/rest/v1/rpc/update_lesson_draft"].includes(path)) {
      const doc = input.doc as Record<string, unknown>;
      delete doc._picked_items;
    }
    if (path === "/rest/v1/rpc/create_lesson_draft") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      const doc = input.doc as typeof lesson;
      if (state.revisions.some((r) => r.lesson_id === doc.id && r.revision === doc.revision)) {
        return send({ message: `DUPLICATE_LESSON 1 ${doc.id}` }, 400);
      }
      const newId = randomUUID();
      const now = new Date().toISOString();
      state.revisions.unshift({
        id: newId,
        lesson_id: doc.id,
        revision: doc.revision,
        body: doc,
        author_id: actor.id,
        published_at: null,
        approved_by: null,
        withdrawn_at: null,
        withdrawal_mode: null,
        withdrawal_reason: null,
        edit_version: 1,
        updated_at: now,
      });
      return send({
        id: newId,
        lesson_id: doc.id,
        revision: doc.revision,
        edit_version: 1,
        updated_at: now,
        issues: doc.rights_status === "approved" ? [] : ["Chưa xác nhận quyền sử dụng."],
      });
    }
    if (path === "/rest/v1/rpc/update_lesson_draft") {
      if (!isStaff(actor.id)) return send({ code: "42501" }, 403);
      const rev = state.revisions.find((r) => r.id === input.draft_id);
      if (!rev) return send({ code: "P0002" }, 404);
      if (rev.published_at) return send({ message: "PUBLISHED_IMMUTABLE" }, 400);
      if (rev.withdrawn_at) return send({ message: "WITHDRAWN_IMMUTABLE" }, 400);
      if (rev.edit_version !== input.expected_edit_version) {
        return send({
          conflict: true,
          id: rev.id,
          current_edit_version: rev.edit_version,
          updated_at: rev.updated_at,
        });
      }
      rev.body = input.doc as typeof lesson;
      rev.edit_version += 1;
      rev.updated_at = new Date().toISOString();
      return send({
        conflict: false,
        id: rev.id,
        lesson_id: rev.lesson_id,
        revision: rev.revision,
        edit_version: rev.edit_version,
        updated_at: rev.updated_at,
        issues: rev.body.rights_status === "approved" ? [] : ["Chưa xác nhận quyền sử dụng."],
      });
    }
    const part=/^\/storage\/v1\/object\/(?:authenticated\/)?private-library\/([\w-]+\.bin)$/.exec(path)?.[1];
    if(part&&req.method==="POST"){
      libraryParts.set(part,rawBuf);
      return send({Key:part});
    }
    if(part&&req.method==="GET"){
      const bytes=libraryParts.get(part);
      if(!bytes)return send(null,404);
      res.writeHead(200,{"Content-Type":"application/octet-stream"});
      return res.end(bytes);
    }
    if (path.startsWith("/storage/v1/object/") && req.method === "POST") {
      if (!isStaff(actor.id)) return send({ message: "forbidden" }, 403);
      const m = /^\/storage\/v1\/object\/(lesson-audio|lesson-media)\/([^/]+)$/.exec(path);
      if (!m) return send({ message: "bad bucket" }, 400);
      const bucket = m[1] as "lesson-audio" | "lesson-media";
      const name = decodeURIComponent(m[2]);
      if (state.assets.some((a) => a.bucket === bucket && a.name === name)) {
        return send({ error: "Duplicate", message: "The resource already exists" }, 409);
      }
      state.assets.unshift({
        bucket,
        name,
        mimetype: String(req.headers["content-type"] ?? "application/octet-stream"),
        size: rawBuf.length,
        created_at: new Date().toISOString(),
      });
      return send({ Key: `${bucket}/${name}` }, 200);
    }
    if (path === "/rest/v1/rpc/import_lessons" && isStaff(actor.id)) {
      state.submitted = true;
      return send(1);
    }
    if (path.startsWith("/rest/v1/rpc/")) {
      const rpcName = path.slice("/rest/v1/rpc/".length);
      const role = actor.id === user.id ? state.role : "learner";
      if (contentStore.handle(rpcName, input, { id: actor.id, email: actor.email, role }, send)) {
        return;
      }
    }
    if (path === "/rest/v1/rpc/read_attempt") return send(null);
    if (path === "/rest/v1/rpc/report_summary") return send([]);
    return send({ message: "unknown request" }, 404);
  });
  return { server, state, contentStore, accountId: user.id, resetCourse: () => { courseProgress = courseStore(); }, resetGrammar: () => { grammarProgress = grammarStore(); } };
}
