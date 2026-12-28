import {speed,extensionMs} from "./timing";
import {includesOption,validChoice} from "../quiz-studio/choices";
import { randomUUID } from "node:crypto";
import type { Command, Failure, View } from "./model";
import { report, type Card, type Result } from "./report";

type Player = Result & { key: string; avatar?:number; answer?: number; took?:number };
export type Game = {
  grace?:boolean; extended?:boolean; hideRanks?:boolean;
  pausedAt?:number; sealed?:boolean; review?:number;
  matchId?: string; teams?: boolean;
  host: string; title: string; locked: boolean; seconds: number; bonus: boolean;
  phase: "lobby" | "playing" | "finished" | "closed"; turn: number; start: number; end: number;
  players: Player[]; cards: Card[]; joinUntil: number;
};
function player(key: string, name: string, status: Player["status"], avatar=0): Player {
  return { id: randomUUID(), key, name, avatar, right: 0, points: 0, status };
}
export function createGame(host: string, options: Extract<Command,{action:"create"}>, title: string,
  cards: Card[], now: number): Game {
  return { host, title, grace:true, matchId:randomUUID(), teams:!!options.teams, locked:false, seconds:options.seconds, bonus:options.bonus, phase:"lobby",
    turn:0, start:0, end:0, players:[player(host,options.name,"in",options.avatar)], cards, joinUntil:now+20*60_000 };
}
const active = (p: Player) => p.status === "in";
function revealed(room: Game, now: number) {
  return room.phase === "playing" && room.pausedAt===undefined && (room.sealed || now >= room.end || room.players.filter(active).every(p => p.answer !== undefined));
}
function begin(room: Game, now: number) {
  if (room.phase==="lobby" && room.teams) {
    const team=room.players.filter(active);
    if(!team.every(p=>p.team))team.forEach((p,i)=>{ p.team = i%2===0 ? 1 : 2; });
  }
  delete room.extended;
  delete room.sealed;
  delete room.pausedAt;
  room.phase = "playing";
  room.locked = true;
  room.start = now + 2500;
  room.end = room.start + room.seconds * 1000;
  for (const p of room.players) {delete p.answer;delete p.took;}
}

export type RoomSnapshot = {
  game:Game; revision:string; now:number;
  picks?:Record<string,[choice:number,received:number,activeMs?:number|null]>;
  count?:number|null;
};

// Polls carry only this turn. A host transition loads the full game, applies
// the same persisted picks, then saves it with the matching revision.
export function materialize(snapshot:RoomSnapshot) {
  const {game, count, picks}=snapshot;
  if(count!=null) {
    const card=game.cards[0];
    game.cards=new Array<Card>(count);
    game.cards[game.turn]=card;
  }
  for(const [key,[choice,received,activeMs]] of Object.entries(picks??{})){
    const action=change(game,key,{action:"answer",turn:game.turn,choice,activeMs:activeMs??undefined,pin:""},received);
    if(action!=="write") throw new Error("Invalid pending choice");
  }
  return game;
}

// Each invocation owns a fresh server snapshot. Only changed revisions get written.
export function change(room: Game, key: string, cmd: Command, now: number): "write" | "read" | Failure {
  const me = room.players.find(p => p.key === key);
  if (room.phase === "closed") return "closed";
  if (room.phase === "lobby" && now >= room.joinUntil && cmd.action !== "close") return "expired";
  if (me?.status === "out") return "removed";
  if (cmd.action === "join" && !me) {
    if (room.phase !== "lobby" || room.locked) return "locked";
    if (room.players.filter(p => p.status !== "out").length >= 30 || room.players.length >= 90) return "full";
    if (room.players.some(p => p.status !== "out" && p.name.normalize("NFKC").toLowerCase() === cmd.name.normalize("NFKC").toLowerCase())) return "duplicate";
    room.players.push(player(key, cmd.name, "waiting",cmd.avatar));
    return "write";
  }
  if (!me) return "needJoin";
  if (cmd.action === "read" || cmd.action === "join") return "read";
  if (cmd.action === "leave" && key !== room.host && room.phase === "lobby") {
    room.players = room.players.filter(p => p !== me);
    for(const p of room.players)delete p.team;
    return "write";
  }
  if(cmd.action==="dress"){
    if(!active(me)||room.phase!=="lobby")return "changed";
    me.avatar=cmd.avatar;
    return "write";
  }
  if (cmd.action === "answer") {
    if (!active(me)) return "denied";
    if (room.phase !== "playing" || room.turn !== cmd.turn || room.pausedAt!==undefined || room.sealed || now < room.start) return "changed";
    if (me.answer !== undefined || now >= room.end) return "read";
    if (!validChoice(room.cards[room.turn].question,cmd.choice)) return "invalid";
    me.answer = cmd.choice;
    const right = cmd.choice === room.cards[room.turn].correct;
    me.took=now-room.start;
    const bonus=right?speed(room,me.took).bonus:0;
    me.marks ??= [];
    me.marks[room.turn] = { choice: cmd.choice, elapsed: now-room.start, bonus,
      ...(cmd.activeMs?{activeMs:Math.min(cmd.activeMs,now-room.start)}:{}) };
    if (right) { me.right++; me.points += 100 + bonus; }
    return "write";
  }
  if (key !== room.host) return "denied";
  if (cmd.action === "close") { room.phase = "closed"; return "write"; }
  if(cmd.action==="configure"){
    if(room.phase!=="lobby")return "changed";
    room.seconds=cmd.seconds;
    room.bonus=cmd.bonus;
    room.grace=true;
    return "write";
  }
  if(cmd.action==="standings"){
    if(room.phase!=="lobby"&&room.phase!=="playing")return "changed";
    room.hideRanks=cmd.hidden;
    return "write";
  }
  if(cmd.action==="extend"){
    if(room.phase!=="playing"||room.turn!==cmd.turn||room.extended||room.pausedAt!==undefined||
       now<room.start||revealed(room,now))return "changed";
    room.extended=true;
    room.end+=extensionMs;
    return "write";
  }
  if(cmd.action==="review"){
    if(room.phase!=="finished"||room.matchId!==cmd.match||cmd.index>=room.cards.length)return "changed";
    if(cmd.index<0)delete room.review;
    else room.review=cmd.index;
    return "write";
  }
  if(cmd.action==="pause"||cmd.action==="resume"||cmd.action==="seal"){
    if(room.phase!=="playing"||room.turn!==cmd.turn||revealed(room,now))return "changed";
    if(cmd.action==="resume"){
      if(room.pausedAt===undefined)return "changed";
      const shift=Math.max(0,now-room.pausedAt);
      room.start+=shift;room.end+=shift;
      delete room.pausedAt;
    }else{
      if(room.pausedAt!==undefined||now<room.start)return "changed";
      if(cmd.action==="pause")room.pausedAt=now;
      else room.sealed=true;
    }
    return "write";
  }
  if (cmd.action === "next") {
    if (room.turn !== cmd.turn || !revealed(room, now)) return "changed";
    if (room.turn + 1 === room.cards.length) room.phase = "finished";
    else { room.turn++; begin(room, now); }
    return "write";
  }
  if (room.phase !== "lobby") return "changed";
  if(cmd.action==="swap"){
    const roster=room.players.filter(active);
    const a=roster.find(p=>p.id===cmd.a),b=roster.find(p=>p.id===cmd.b);
    if(!room.teams||!a||!b)return "changed";
    roster.forEach((p,i)=>{p.team??=i%2===0?1:2;});
    if(a.team===b.team)return "changed";
    [a.team,b.team]=[b.team,a.team];
    return "write";
  }
  if(cmd.action==="admit"){
    const pending=room.players.filter(p=>p.status==="waiting"&&cmd.ids.includes(p.id));
    if(pending.length!==cmd.ids.length)return "changed";
    for(const p of pending)p.status="in";
    for(const p of room.players)delete p.team;
    return "write";
  }
  if (cmd.action === "lock") { room.locked = cmd.locked; return "write"; }
  if (cmd.action === "member") {
    const target = room.players.find(p => p.id === cmd.id);
    if (!target || me === target || target.status === "out") return "denied";
    if(cmd.approve&&target.status!=="waiting")return "changed";
    for(const p of room.players)delete p.team;
    target.status = cmd.approve ? "in" : "out";
    return "write";
  }
  if (cmd.action !== "start") return "denied";
  if(room.players.some(p=>p.status==="waiting"))return "changed";
  if (room.players.filter(active).length < 2) return "alone";
  for (const p of room.players) if (!active(p)) p.status = "out";
  begin(room, now);
  return "write";
}

export function present(room: Game, pin: string, key: string, now: number): View {
  const me = room.players.find(p => p.key === key)!;
  const host = key === room.host;
  const phase = me.status !== "in" ? "waiting" : revealed(room, now) ? "reveal" : room.phase;
  const open = phase === "finished" || (phase === "reveal"&&!room.hideRanks);
  const card = room.cards[room.turn];
  const players = phase === "waiting" ? [] : room.players.filter(active).map((p,i) => {
    // Do not publish current points or ranks while someone can still answer.
    const scored = !open && p.answer === card.correct;
    const team = p.team ?? (room.teams ? (i%2===0 ? 1 as const : 2 as const) : undefined);
    return { id:p.id, name:p.name, avatar:p.avatar, team, right:room.hideRanks&&!open?0:p.right - Number(scored), points:open ? p.points : 0,
      answered:p.answer !== undefined, rank:0 };
  });
  players.sort((a,b) => b.points-a.points);
  players.forEach((p,i) => p.rank = i && players[i-1].points === p.points ? players[i-1].rank : i+1);
  const counts=phase==="reveal"?card.question.options.map((_,i)=>
    room.players.filter(p=>active(p)&&includesOption(card.question,p.answer,i)).length):undefined;
  return { pin, teams:room.teams, grace:room.grace, extended:room.extended, hideRanks:room.hideRanks, title:room.title, host, me:me.id, phase, locked:room.locked, now, start:room.start,
    ...(room.phase==="lobby"?{joinUntil:room.joinUntil}:{}),
    ...(room.pausedAt!==undefined?{paused:true}:{}),
    end:room.pausedAt===undefined?room.end:now+(room.end-room.pausedAt), seconds:room.seconds, bonus:room.bonus, turn:room.turn, count:room.cards.length,
    players, queue:host ? room.players.filter(p=>p.status==="waiting").map(({id,name,avatar})=>({id,name,avatar})) : [],
    ...(phase === "playing" || phase === "reveal" ? { question:card.question, answer:me.answer, took:me.took } : {}),
    ...(phase === "reveal" ? { counts, correct:card.correct, reading:card.reading, explanation:card.explanation } : {}),
    ...(phase === "finished" && room.matchId ? { match:room.matchId,review:room.review,report:report(room,host ? undefined : me.id), reportId:host ? room.matchId : undefined } : {}) };
}
