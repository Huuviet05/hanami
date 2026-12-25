import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import lesson from "../../seed/LES-N5-001.json" with { type: "json" };
import { book } from "./study";
import { cardFixture } from "./cards";

// Local PostgREST stand-in for browser tests. Firebase sign-in uses the official Auth Emulator.
export function fixture() {
  const user = { id: randomUUID(), email: "test@example.invalid" };
  const state = {
    cards: cardFixture(),
    active: false,
    role: "learner",
    profile: null as null | Record<string, unknown>,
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
      input.address === user.email &&
      input.subject &&
      input.issuer === "b".repeat(64)
    ) {
      state.active = true;
      return send("c".repeat(64));
    }
    if (!state.active || req.headers["x-hanami-session"] !== "c".repeat(64)) return send(null);
    const cards = state.cards.rpc(path, input.payload);
    if (cards) return send(cards);
    if (path === "/rest/v1/rpc/current_account") return send({ ...user, role: state.role });
    if (path === "/rest/v1/rpc/end_session") {
      state.active = false;
      return send(null, 204);
    }
    if (path === "/rest/v1/profiles") {
      if (req.method === "PATCH") state.profile = { ...state.profile, ...input };
      if (req.method === "POST") {
        state.profile = input;
        return send({}, 201);
      }
      return send(state.profile ? [state.profile] : []);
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
    if (path === "/rest/v1/rpc/start_lesson" && state.published) return send(state.attemptId);
    if (path === "/rest/v1/rpc/read_attempt" && input.attempt_id === state.attemptId) {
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
