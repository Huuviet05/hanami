"use client";
import Link from "next/link";
import { ArrowRight, Check, CheckCheck, Link2, Lightbulb, Layers3 } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { Button } from "@/components/ui/button";
import { directions } from "../cards/model";
import { capacity, kinds, labels, type Config, type Source } from "./model";

const icons = { single: Check, multi: CheckCheck, pairs: Link2 };

export function Setup({ sources, config, update, start, busy, signedIn, unavailable }: {
  sources: Source[]; config: Config; update: (value: Config) => void;
  busy: boolean; start: () => void; signedIn: boolean; unavailable: boolean;
}) {
  const tr = useI18n();
  const current = sources.find(s => s.id === config.source)!;
  const groups = [...new Set(sources.map(s => s.group))];
  const match = config.kind === "pairs";
  const maximum = capacity(current, config.kind);
  const change = (next: Partial<Config>) => update({ ...config, ...next });
  const name = (s: Source) => s.name === "Chưa phân bộ" ? tr("Chưa phân bộ") : s.name;
  return <div className="dq-setup">
    <header className="dq-heading">
      <Layers3 aria-hidden="true" size={28} />
      <h1>{tr("Quiz từ bộ thẻ")}</h1>
    </header>
    <p className="text-muted">{tr(signedIn?"Lượt đã làm xong được lưu riêng. Lịch ôn FSRS giữ nguyên.":"Luyện riêng, không thay đổi lịch ôn FSRS. Kết quả chỉ giữ trong lượt này.")}</p>
    <Link className="dq-link mr-5" href="/quiz">{tr("Thư viện quiz")}</Link>
    <Link href={"/phong" + (current.group==="personal" ? "" : "?deck="+current.id)} className="dq-link mb-3">
      {tr("Chơi cùng bạn bè bằng PIN")} <ArrowRight size={16}/>
    </Link>
    <section inert={busy} className="surface dq-form">
      {unavailable && <p role="alert">{tr("Không mở được bộ thẻ. Hãy kiểm tra tài khoản và thử lại.")}</p>}
      <div>
        <label htmlFor="dq-source">{tr("Bộ thẻ")}</label>
        <select id="dq-source" value={current.id} onChange={e => {
          const source = sources.find(s => s.id === e.target.value)!;
          const kind = !source.choices ? "pairs" : config.kind;
          change({ source: source.id, kind });
        }}>
          {groups.map(group => <optgroup key={group} label={group === "personal" ? tr("Bộ của tôi") : group}>
            {sources.filter(s => s.group === group).map(s =>
              <option key={s.id} value={s.id}>{s.group !== "personal" && s.group + " · "}{name(s)}</option>)}
          </optgroup>)}
        </select>
        <p role="status" className="dq-small mt-2">{tr("{0} từ có thể ghép cặp · {1} từ có phương án cùng từ loại", current.pairs, current.choices)}</p>
        {!signedIn && <Link className="dq-link" href="/dang-nhap">{tr("Đăng nhập để dùng bộ thẻ cá nhân")}</Link>}
        {current.group === "personal" && <p className="dq-small mt-2">{tr("Tính cả bộ con. Thêm nhãn danh từ, động từ, tính từ hoặc phó từ nếu thẻ chưa có từ loại.")}</p>}
      </div>
      <fieldset>
        <legend>{tr("Dạng câu hỏi")}</legend>
        <div className="dq-types">
          {kinds.map(kind => {
            const Icon = icons[kind];
            return <button key={kind} aria-pressed={config.kind === kind}
              onClick={() => change({ kind })}><Icon size={19} />{tr(labels[kind])}</button>;
          })}
        </div>
        <p className="dq-small mt-2">{tr(match ? "Ghép bốn cặp mỗi câu. Chạm lại một ô để tháo cặp." :
          config.kind === "multi" ? "Chọn đủ hai đáp án tương ứng với hai từ, không chọn dư." : "Chọn một đáp án trong bốn phương án.")}</p>
      </fieldset>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <label>{tr("Hướng kiểm tra")}
          <select value={config.direction} onChange={e => change({ direction: e.target.value === "ja" ? "ja" : "vi" })}>
            <option value="ja">{tr(directions.ja)}</option><option value="vi">{tr(directions.vi)}</option>
          </select>
        </label>
        <label>{tr("Số câu")}
          <select id="dq-count" disabled={!maximum} value={Math.min(config.count, maximum)} onChange={e => change({ count: Number(e.target.value) })}>
            {!maximum && <option value={0}>0</option>}
            {Array.from({length: maximum}, (_, i) => <option key={i} value={i+1}>{i+1}</option>)}
          </select>
        </label>
      </div>
      {maximum>0 && <div className="dq-maximum">
        <span className="dq-small">{tr("Tối đa {0} câu",maximum)}</span>
        <button type="button" disabled={config.count>=maximum} onClick={()=>change({count:maximum})}>{tr("Chọn tất cả")}</button>
      </div>}
      <label className="dq-guided">
        <Lightbulb size={20} /><span>{tr("Cho phép gợi ý")}<small>{tr("Câu đúng nhờ gợi ý được tính riêng.")}</small></span>
        <input type="checkbox" checked={config.guided} onChange={e => change({ guided: e.target.checked })} />
      </label>
      {maximum ? <Button disabled={busy} onClick={start}>{busy ? tr("Đang xử lý…") : tr("Bắt đầu luyện")} <ArrowRight /></Button>
        : <p role="status" className="dq-small">{tr(match ? "Cần ít nhất bốn từ khác nghĩa. Chọn bộ khác hoặc thêm thẻ." : "Cần bốn từ cùng từ loại. Hãy thử ghép cặp hoặc chọn bộ khác.")}</p>}
    </section>
  </div>;
}
