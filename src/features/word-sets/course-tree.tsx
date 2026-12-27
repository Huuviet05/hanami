"use client";

import { useI18n } from "@/i18n/client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ListTree, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { courseCounts, type Progress } from "./course-review";
import { isMimikara, levels, type Level, type Unit, unitLabel } from "./course";
import { sectionLink, sectionsFor, type Section } from "./sections";

export function CourseTree({ units, selected, progress, now, ready }: {
  units: Unit[]; selected: Section; progress: Progress; now: number; ready: boolean;
}) {
  const tr = useI18n();
  const count = useMemo(() => courseCounts(progress, now), [progress, now]);
  const [expanded, setExpanded] = useState<Level | null>(selected.level);
  const [branch, setBranch] = useState<Pick<Unit, "level" | "unit"> | null>(isMimikara(selected.level) ? selected : null);
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [toggled, setToggled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { setCollapsed(localStorage.getItem("hanami:tree-hidden") === "1"); } catch { /* Session only. */ }
    }, 0);
    return () => clearTimeout(timer);
  }, []);
  function togglePanel() {
    setToggled(true);
    setCollapsed(!collapsed);
    try { localStorage.setItem("hanami:tree-hidden", collapsed ? "0" : "1"); } catch { /* Session only. */ }
  }
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const group = current?.closest<HTMLElement>(".tree-group");
    if (current && group) group.scrollTop = Math.max(0, current.offsetTop - 100);
  }, [open, selected, collapsed]);

  function numbers(level: Level, from: number, to: number) {
    const { fresh, learning, due } = count(level, from, to);
    return <>
      <span className="tree-new" data-empty={!fresh}>{ready ? fresh : "–"}<span className="sr-only"> {tr("thẻ mới")}</span></span>
      <span className="tree-learning" data-empty={!learning}>{ready ? learning : "–"}<span className="sr-only"> {tr("đang học")}</span></span>
      <span className="tree-due" data-empty={!due}>{ready ? due : "–"}<span className="sr-only"> {tr("đến hạn")}</span></span>
    </>;
  }

  function leaf(s: Section, title: string) {
    const current = s.level === selected.level && s.unit === selected.unit && s.part === selected.part;
    return (
      <Link key={s.part} prefetch={false} href={sectionLink(s)} onClick={() => setOpen(false)}
        aria-current={current ? "page" : undefined} className="tree-leaf">
        <span className="tree-name">
          {!isMimikara(s.level) && <small>{String(s.unit).padStart(2, "0")}</small>}
          <span>{title}</span>
          {isMimikara(s.level) && <small>#{s.from}–{s.to}</small>}
        </span>
        {numbers(s.level, s.from, s.to)}
      </Link>
    );
  }

  return (
    <aside className="vocab-menu" data-collapsed={collapsed} data-toggled={toggled} onKeyDown={e => {
      if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    }}>
      <button type="button" className="tree-collapse" onClick={togglePanel} aria-controls="vocab-tree"
        aria-expanded={!collapsed} aria-label={collapsed ? tr("Hiện mục lục") : tr("Ẩn mục lục")}
        title={collapsed ? tr("Hiện mục lục") : tr("Ẩn mục lục")}>
        {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
      </button>
      <button ref={toggle} className="tree-toggle" aria-expanded={open} aria-controls="vocab-tree"
        onClick={() => setOpen(v => !v)}>
        <ListTree size={20} /> <span>{tr("Mục lục")}</span>
        <small>{units.find(u => u.level === selected.level)?.book}</small>
        <ChevronDown size={16} />
      </button>
      <nav ref={nav} id="vocab-tree" data-open={open} aria-label={tr("Mục lục")}>
        <div className="tree-head">
          <h2><ListTree size={18} /> {tr("Mục lục")}</h2>
          <span className="tree-new">{tr("Mới")}</span>
          <span className="tree-learning" title={tr("Thẻ đang chờ bước học hoặc học lại")}>{tr("Đang học")}</span>
          <span className="tree-due" title={tr("Thẻ có thể ôn ngay")}>{tr("Đến hạn")}</span>
        </div>
        {levels.map(level => {
          const items = units.filter(u => u.level === level);
          const visible = expanded === level;
          return (
            <div className="tree-book" key={level}>
              <button className="tree-level" aria-expanded={visible}
                onClick={() => setExpanded(visible ? null : level)}>
                <span className="tree-name"><ChevronRight size={16} />{level} <small>{items[0].book}</small></span>
                {numbers(level, items[0].stt_from, items[items.length - 1].stt_to)}
              </button>
              {visible && <div className="tree-group">
                {items.map(u => {
                  const parts = sectionsFor(u);
                  if (!isMimikara(level)) return <div key={u.unit}>{leaf(parts[0], u.title_vi)}</div>;
                  const active = branch?.level === level && branch.unit === u.unit;
                  return (
                    <div key={u.unit}>
                      <button className="tree-unit" aria-expanded={active} onClick={e => {
                        const group = e.currentTarget.closest<HTMLElement>(".tree-group");
                        const button = e.currentTarget;
                        setBranch(active ? null : u);
                        requestAnimationFrame(() => { if (group) group.scrollTop = button.offsetTop; });
                      }}>
                        <span className="tree-name"><ChevronRight size={15} />
                          <span><b>{tr.section(unitLabel(u))}</b> · <span lang="vi">{u.title_vi}</span></span>
                        </span>
                        {numbers(level, u.stt_from, u.stt_to)}
                      </button>
                      {active && <div className="tree-parts">
                        {parts.map(s => leaf(s, tr.section(s.label)))}
                      </div>}
                    </div>
                  );
                })}
              </div>}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
