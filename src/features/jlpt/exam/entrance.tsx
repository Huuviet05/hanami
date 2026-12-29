import { useState } from "react";
import { ArrowRight, AudioLines, BookOpen, Check, Clock3, Headphones, History, Type } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n/client";
import { label, type Session } from "../session/cache";
import { shape, supplements } from "./edition";
import { clock, minutes, parts, periods, range, type Lobby } from "./model";
import s from "./exam.module.css";

async function speaker() {
  const ctx = new AudioContext();
  try {
    await ctx.resume();
    for (const [i, freq] of [520, 740].entries()) {
      const osc = ctx.createOscillator(), gain = ctx.createGain(), t = ctx.currentTime + i * .36;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.12, t + .03);
      gain.gain.linearRampToValueAtTime(0, t + .3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + .32);
    }
    await new Promise(resolve => setTimeout(resolve, 800));
  } finally { await ctx.close(); }
}

export function Entrance({ lobby, busy, offset, page, read, start }: {
  lobby: Lobby; busy: boolean; offset: number; page: (n: number) => void;
  read: (id: string) => void; start: (p: Session) => void;
}) {
  const tr = useI18n();
  const [period, select] = useState<Session>(lobby.active ?? periods[0]);
  const [sound, test] = useState<"off" | "testing" | "ok" | "failed">("off");
  const [heard, confirm] = useState(false);
  const active = lobby.history.find(h => h.status === "running" || h.status === "break");
  const chosen = lobby.active ?? period;
  const { V, G, R, L } = shape(chosen);
  return <>
    <section className={s.cover}>
      <div className={s.seal} aria-hidden="true"><span lang="ja">模擬試験</span><b>N3</b><span>{label(chosen)}</span></div>
      <div className={s.intro}>
        <h1>{tr("Thi thử JLPT N3")}</h1>
        <p>{tr("3 phần · 140 phút · {0} câu", range(chosen, 2)[1])}</p>
        <label className={s.picker}>{tr("Chọn kỳ thi")}
          <select disabled={!!lobby.active || busy} value={chosen} onChange={e => select(e.target.value as Session)}>
            {periods.map(p => <option key={p} value={p}>{label(p)}</option>)}
          </select>
        </label>
      </div>
      <ol className={s.plan}>
        {parts.map((part, i) => {
          const Icon = [Type, BookOpen, AudioLines][i];
          return <li key={part}><Icon aria-hidden size={20}/><strong>{tr(part)}</strong><span>{tr("{0} câu", [V, G + R, L][i])} · {tr("{0} phút", minutes[i])}</span></li>;
        })}
      </ol>
    </section>
    <div className={s.start}>
      {!lobby.available ? <p role="alert">{tr("Kho trực tuyến tạm thời chưa sẵn sàng.")}</p> :
        lobby.active ? <>
          <span><Clock3/>{tr("Bạn có một lượt thi chưa kết thúc.")}</span>
          <Button disabled={busy} onClick={() => active ? read(active.id) : page(0)}>{tr("Tiếp tục thi")}<ArrowRight/></Button>
        </> : <>
          <Button variant="outline" disabled={busy || sound === "testing"} onClick={async () => {
            test("testing"); confirm(false);
            try { await speaker(); test("ok"); } catch { test("failed"); }
          }}><Headphones/>{tr("Thử loa")}</Button>
          <label className={s.check}><input type="checkbox" checked={heard} disabled={sound !== "ok"}
            onChange={e => confirm(e.target.checked)}/>{tr("Tôi nghe rõ hai tiếng bíp")}</label>
          {sound === "failed" && <span role="alert">{tr("Hãy kiểm tra loa và thử lại.")}</span>}
          <Button disabled={busy || !heard} onClick={() => start(chosen)}>{tr("Bắt đầu thi")}<ArrowRight/></Button>
        </>}
    </div>
    <div className={s.notes}>
      <p><Check size={17}/>{tr("Có {0} kỳ thi thử. Số câu thay đổi theo kỳ.", periods.length)}</p>
      <p><Check size={17}/>{tr("Giờ thi vẫn chạy khi đóng trang. Nghỉ giữa các phần, hoàn thành trong 24 giờ. Nộp hết bài mới xem đáp án.")}</p>
      <p><Check size={17}/>{tr("Đề ôn tập theo nhãn kỳ của LearnWithSubs. Chưa xác minh là nguyên đề do ban tổ chức công bố.")}</p>
      {supplements[chosen] && <p><Check size={17}/>{tr("Kỳ này dùng thêm học liệu từ Gokakuya.")}</p>}
    </div>
    <h2 className={s.history}><History size={21}/>{tr("Lịch sử thi thử")}</h2>
    {!lobby.history.length && <p className={s.muted}>{tr("Lượt thi đầu tiên của bạn sẽ xuất hiện ở đây.")}</p>}
    {lobby.history.map(h => {
      const complete = h.status === "done";
      const open = h.status === "running" || h.status === "break";
      return <button key={h.id} className={s.record} disabled={busy || !lobby.available || (!complete && !open) || (complete && lobby.active === h.period)}
        onClick={() => read(h.id)}>
        <strong>N3 · {label(h.period)}</strong>
        <time>{new Date(h.created_at).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })}</time>
        <span>{complete ? clock(h.elapsed.reduce((a,b) => a + b, 0)) : open ? tr("Phần {0}", h.stage + 1) : ""}</span>
        <b>{complete ? h.score + "/" + h.total : open ? tr("Tiếp tục thi") : h.status === "incident" ? tr("Sự cố nghe") : tr("Đã bỏ dở")}</b>
        {(complete || open) && <ArrowRight size={17}/>}
      </button>;
    })}
    <div className={s.row}>
      {offset > 0 && <Button variant="outline" onClick={() => page(offset-20)}>{tr("Trang trước")}</Button>}
      {lobby.history.length === 20 && <Button variant="outline" onClick={() => page(offset+20)}>{tr("Trang sau")}</Button>}
    </div>
  </>;
}
