import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import lesson from "../../seed/LES-N5-001.json" with { type: "json" };
import { book } from "./study";
import { cardFixture } from "./cards";
import { quizFixture } from "./quiz";

// Local PostgREST stand-in for browser tests. Firebase sign-in uses the official Auth Emulator.
export function fixture() {
  const user = { id: randomUUID(), email: "test@example.invalid" };
  const otherUser = { id: randomUUID(), email: "other@example.invalid" };
  const state = {
    cards: cardFixture(),
    quiz: quizFixture(),
    active: false,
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
    useUnifiedLessonQuiz: false,
  };
  const server = createServer(async (req, res) => {
    const url = new URL(req.url!, "http://127.0.0.1:3211");
    const path = url.pathname;
    const send = (data: unknown, status = 200) => {
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(data));
    };
    let text = "";
    for await (const chunk of req) text += chunk;
    const input = text ? JSON.parse(text) : {};
    if (
      path === "/rest/v1/rpc/issue_session" &&
      input.subject &&
      input.issuer === "b".repeat(64)
    ) {
      if (input.address === user.email) {
        state.active = true;
        return send("c".repeat(64));
      }
      if (input.address === otherUser.email) {
        state.activeOther = true;
        return send("d".repeat(64));
      }
    }
    const token = req.headers["x-hanami-session"];
    const actor =
      state.active && token === "c".repeat(64)
        ? user
        : state.activeOther && token === "d".repeat(64)
          ? otherUser
          : null;
    if (!actor) return send(null);
    const activeProfile = actor.id === user.id ? state.profile : state.otherProfile;
    const tz = String(activeProfile?.timezone ?? "Asia/Ho_Chi_Minh");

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

    if (path === "/rest/v1/rpc/save_note" && input.payload?.sense) {
      state.savedSenseIds.add(String(input.payload.sense));
    }
    const cards = state.cards.rpc(path, input.payload);
    if (cards) return send(cards);
    if (path === "/rest/v1/rpc/current_account") return send({ ...actor, role: actor.id === user.id ? state.role : "learner" });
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
    if (path === "/rest/v1/lesson_revisions" && state.role === "editor") {
      return send(
        url.searchParams.has("id")
          ? [{ body: lesson, author_id: user.id, published_at: null, approved_by: null }]
          : [
              {
                title: lesson.title_vi,
                revision: 1,
                lesson_id: lesson.id,
                id: state.draftId,
                level: lesson.level,
              },
            ],
      );
    }
    if (path === "/rest/v1/rpc/review_issues") return send(["Chưa xác nhận quyền sử dụng."]);
    if (path === "/rest/v1/rpc/import_lessons" && state.role === "editor") {
      state.submitted = true;
      return send(1);
    }
    if (path === "/rest/v1/rpc/read_attempt") return send(null);
    if (path === "/rest/v1/rpc/report_summary") return send([]);
    return send({ message: "unknown request" }, 404);
  });
  return { server, state };
}
