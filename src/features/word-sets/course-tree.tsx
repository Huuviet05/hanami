"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, FileText, Folder, FolderOpen, ListTree } from "lucide-react";
import { levels, type Level, type Unit, unitLabel } from "./course";
import { sectionLink, sectionsFor, type Section } from "./sections";

export function CourseTree({ units, selected }: { units: Unit[]; selected: Section }) {
  const [expanded, setExpanded] = useState<Level | null>(selected.level);
  const [branch, setBranch] = useState<number | null>(selected.level === "N3" ? selected.unit : null);
  const [open, setOpen] = useState(false);
  const nav = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const current = nav.current?.querySelector<HTMLElement>('[aria-current="page"]');
    const group = current?.closest<HTMLElement>(".tree-group");
    if (current && group) group.scrollTop = Math.max(0, current.offsetTop - 100);
  }, [open, selected]);

  function leaf(s: Section, title: string) {
    const current = s.level === selected.level && s.unit === selected.unit && s.part === selected.part;
    return (
      <Link key={s.part} prefetch={false} href={sectionLink(s)} onClick={() => setOpen(false)}
        aria-current={current ? "page" : undefined} className="tree-leaf">
        {s.level === "N3" ? <FileText size={15} /> : <span className="tabular">{String(s.unit).padStart(2, "0")}</span>}
        <span>{title}</span>
        {s.level === "N3" && <small>#{s.from}–{s.to}</small>}
      </Link>
    );
  }

  return (
    <aside className="vocab-menu" onKeyDown={e => {
      if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    }}>
      <button ref={toggle} className="tree-toggle" aria-expanded={open} aria-controls="vocab-tree"
        onClick={() => setOpen(v => !v)}>
        <ListTree size={20} /> <span>Mục lục</span>
        <small>{units.find(u => u.level === selected.level)?.book}</small>
        <ChevronDown size={16} />
      </button>
      <nav ref={nav} id="vocab-tree" data-open={open} aria-label="Mục lục">
        <h2><ListTree size={18} /> Mục lục</h2>
        {levels.map(level => {
          const items = units.filter(u => u.level === level);
          const visible = expanded === level;
          const Icon = visible ? FolderOpen : Folder;
          return (
            <div key={level}>
              <button className="tree-level" aria-expanded={visible}
                onClick={() => setExpanded(visible ? null : level)}>
                <Icon size={20} /><span>{level} <small>{items[0].book}</small></span>
                <ChevronRight size={16} />
              </button>
              {visible && <div className="tree-group">
                {items.map(u => {
                  const parts = sectionsFor(u);
                  if (level !== "N3") return <div key={u.unit}>{leaf(parts[0], u.title_vi)}</div>;
                  return (
                    <div key={u.unit}>
                      <button className="tree-unit" aria-expanded={branch === u.unit} onClick={e => {
                        const group = e.currentTarget.closest<HTMLElement>(".tree-group");
                        const button = e.currentTarget;
                        setBranch(branch === u.unit ? null : u.unit);
                        requestAnimationFrame(() => { if (group) group.scrollTop = button.offsetTop; });
                      }}>
                        <ChevronRight size={15} />
                        <span><b>{unitLabel(u)}</b> · {u.title_vi}</span>
                      </button>
                      {branch === u.unit && <div className="tree-parts">
                        {parts.map(s => leaf(s, s.label))}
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
