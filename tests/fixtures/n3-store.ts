import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { errataDirectory } from "../../src/features/jlpt/session/errata";
import type { Drill,Kind,Paper } from "../../src/features/jlpt/coach/plan";
import { solutionDirectory } from "../../src/features/jlpt/review/solutions";
import { directory } from "../../src/features/jlpt/session/catalog";

type RecordDraft = { period: string; subject: string; revision: number; marks: number[]; at: number };

export function n3Store(path: string, variant: "default"|"readiness"|"empty"|"locked"="default") {
  // Fake metadata, never a substitute question or answer key. The server
  // selects the actual items from the same verified archive as production.
  const papers:Paper[] = (["2022-12","2021-12"] as const).map((period,i)=>({
    period,id:randomUUID(),edition:1,ended:new Date(Date.now()-86400000*i).toISOString(),
    elapsed:[50,30,10],states:(i ? "WWB":"WC").padEnd(101,"C"),
  }));
  const calendar={today:"2027-01-04",zone:"Asia/Ho_Chi_Minh",budget:15,revision:0,
    goal:null as Record<string,unknown>|null,learned:[]};
  for (const [i,p] of papers.entries()) p.ended="2027-01-0"+(4-i)+"T08:00:00Z";
  if(variant==="empty") papers.length=0;
  if(variant==="readiness") for(const p of papers) {
    p.elapsed=[1750,4100,2400];
    p.states=p.states.slice(0,61)+"WWWWWW"+p.states.slice(67);
  }
  let drill:Drill|undefined;
  let answerKey:number[]=[];
  const objects = readObjects(path, directory);
  const solutions = process.env.HANAMI_N3_SOLUTIONS && readObjects(process.env.HANAMI_N3_SOLUTIONS, solutionDirectory);
  const corrections = process.env.HANAMI_N3_ERRATA && readObjects(process.env.HANAMI_N3_ERRATA, errataDirectory);
  function readObjects(path: string, entry: [number, number, string]) {
    const file = readFileSync(path);
    const objects = new Map<string, Buffer>();
    const add = ([start, length, hash]: [number, number, string]) => {
      const data = file.subarray(start, start + length);
      if (createHash("sha256").update(data).digest("hex") !== hash) throw Error("Wrong N3 file");
      objects.set(hash + ".bin", data);
      return data;
    };
    const index: Record<string, [number, number, string]> = JSON.parse(add(entry).toString());
    Object.values(index).forEach(add);
    return objects;
  }
  const drafts = new Map<string, RecordDraft>();
  const last = new Map<string, RecordDraft>();
  const proof = (v: number) => createHash("sha256").update("n3-read-v" + v)
    .update(createHash("sha256").update("b".repeat(64)).digest()).digest("hex");
  // Browser fixture. PostgreSQL transitions and ownership are checked in n3_exam.sql.
  let key: number[] = [];
  let revision = 0, streak = 0;
  let exam = { id: randomUUID(), period:"", edition:1, revision:1, status:"running", stage:0, pos:0,
    deadline: "", marks: Array<number>(101).fill(0), flags: [] as number[], checkpoint:0, played:0, faults:0 };
  return {
    planner(cmd:{op:string;revision:number;weekdays:number[];target:string;minutes:number;skip:boolean}) {
      if(cmd.op!=="read"){
        if(cmd.revision!==calendar.revision) return {error:"conflict"};
        const {target,minutes,weekdays,skip}=cmd;
        calendar.goal=cmd.op==="stop"?null:{target,minutes,weekdays,skip};
        calendar.revision++;
      }
      return calendar;
    },
    coach(cmd:{op:string;id:string;source_id:string;period:Paper["period"];kind:Kind;
      positions:number[];solution:number[];marks:number[];revision:number}) {
      if (cmd.op==="overview" && variant==="locked") return {error:"locked"};
      if (cmd.op==="overview") return {papers,drills:drill?[drill]:[],excluded:[],
        activity:papers.length?{[papers[0].id]:[50000,40000,60000,...Array(98).fill(0)]}:{}};
      if (cmd.op==="create" && !drill) {
        answerKey=cmd.solution;
        drill={id:randomUUID(),source_id:cmd.source_id,period:cmd.period,edition:1,kind:cmd.kind,
          positions:cmd.positions,marks:cmd.positions.map(()=>0),score:null,created_at:new Date().toISOString(),
          revision:1,status:"open",ended_at:null};
        return drill;
      }
      if (!drill || cmd.id!==drill.id) return {error:"missing"};
      if (cmd.op==="read") return drill;
      if (cmd.revision!==drill.revision || drill.status!=="open") return {error:"conflict"};
      drill.revision++;
      drill.marks=cmd.marks;
      if (cmd.op==="finish") {
        drill.status="done"; drill.key=answerKey;
        drill.score=cmd.marks.filter((v,i)=>v===answerKey[i]).length;
        drill.ended_at=new Date().toISOString();
      }
      return drill;
    },
    complete() {
      exam.status = "done";
      exam.marks[0] = key[0] % 4 + 1;
    },
    review(cmd: { op:string; index:number; mark:number; revision:number }) {
      if (exam.status !== "done") return { items: [], active:exam.period };
      if (cmd.op === "errors") return { active:null, items:[0,1].map(idx => ({
        id:exam.id, period:exam.period, idx, edition:exam.edition, subject:"V", num:idx+1,
        last_seen:new Date().toISOString(), misses:1, blank:idx===1, revision, streak,
      })) };
      if (cmd.revision !== revision) return {error:"conflict"};
      streak = Number(cmd.mark === key[cmd.index]);
      return { revision:++revision, streak, correct:key[cmd.index] };
    },
    finishAudio() {
      if (exam.stage!==2) throw Error("Not listening");
      exam.played=28;
      exam.pos=100;
      exam.revision++;
    },
    expire(inMs=0) { exam.deadline = new Date(inMs ? Date.now()+inMs : 0).toISOString(); },
    exam(cmd: { op:string; period:string; edition?:number; marks:number[]; pos:number; flags:number[]; solution:number[] }) {
      const now = new Date().toISOString();
      if (exam.status === "done") {
        const done = { ...exam, key, now, elapsed:[10,10,10], score:0, total:key.length, created_at:now };
        return cmd.op === "list" ? { available:true, active:null, history:[done] } : done;
      }
      if (cmd.op === "list") return { available:true, active:null, history:[] };
      if (cmd.op === "start") {
        if (cmd.solution.length !== 101) throw Error("Missing key");
        key = cmd.solution;
        exam.period = cmd.period;
        exam.edition = cmd.edition ?? 1;
        exam.deadline = new Date(Date.now()+1800000).toISOString();
      } else if (cmd.op === "read" && exam.deadline < now) {
        exam = { ...exam, stage:1, pos:35, status:"break" };
      } else if (cmd.op === "finish" && exam.stage===1) {
        exam = { ...exam, stage:2, pos:73, status:"break", flags:[] };
      } else if (cmd.op === "next") {
        exam.status = "running";
        exam.deadline = new Date(Date.now()+(exam.stage===2?2400000:4200000)).toISOString();
      } else if (cmd.op === "save") {
        exam.marks.splice([0,35,73][exam.stage], cmd.marks.length,...cmd.marks);
        exam.pos=cmd.pos;
        exam.flags=cmd.flags;
      }
      exam.revision++;
      return {...exam, now, saved:now};
    },
    object(name: string, token: unknown, corrected: boolean) {
      if (token === proof(5) && solutions) return solutions.get(name);
      if (token === proof(corrected ? 3 : 1)) return corrected ? corrections && corrections.get(name) : objects.get(name);
    },
    progress(actor: string, p: RecordDraft) {
      if (!p.period) return { available: true, ...last.get(actor) };
      const key = [actor, p.period, p.subject].join(":");
      const stored = drafts.get(key);
      if (!p.marks) return stored ?? { revision: 0 };
      if ((stored?.revision ?? 0) !== p.revision) return { error: "conflict" };
      const next = { ...p, revision: p.revision + 1 };
      drafts.set(key, next);
      last.set(actor, next);
      return next;
    },
  };
}
