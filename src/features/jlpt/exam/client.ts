import type { Item, Lobby, Run } from "./model";

export class ExamError extends Error {
  constructor(public status: number) { super("Exam request failed"); }
}
export function examApi(account: string, drill = false) {
  async function request(cmd: object, endpoint = "exam") {
    const res = await fetch("/api/v1/jlpt/" + endpoint, {
      method: "POST", cache: "no-store", keepalive: true, signal: AbortSignal.timeout(30000),
      headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...cmd, account }),
    });
    if (!res.ok) throw new ExamError(res.status);
    return res;
  }
  return {
    account,
    async review<T>(cmd: object): Promise<T> { return (await request(cmd,drill ? "coach" : "review")).json(); },
    async planner<T>(cmd: object): Promise<T> { return (await request(cmd,"planner")).json(); },
    async coach<T>(cmd: object): Promise<T> { return (await request(cmd,"coach")).json(); },
    async list(offset = 0): Promise<Lobby> { return (await request({ op: "list", offset })).json(); },
    async send(cmd: object) {
      const sent = performance.now();
      const { run, items }: { run: Run; items?: Item[] } = await (await request(cmd)).json();
      const received = performance.now();
      // Account for round-trip latency without trusting the wall clock of the device.
      const until = received + Date.parse(run.deadline) - Date.parse(run.now) - (received - sent) / 2;
      return { run, items, until };
    },
    async asset(id: string, name: string) { return (await request({ op: "asset", id, name },drill ? "coach" : "exam")).blob(); },
  };
}
export type Api = ReturnType<typeof examApi>;
export type PageData = Awaited<ReturnType<Api["send"]>>;
