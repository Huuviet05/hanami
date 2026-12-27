"use client";

import Link from "next/link";
import { BookOpen, Check, Clock3, LockKeyhole, Play } from "lucide-react";
import { completion, useSession } from "@/features/progress/store";
import { lessonPath, stepLinks, type Lesson } from "@/features/lesson/model";
import { buttonVariants } from "@/components/ui/button";
import { HeroBanner } from "@/components/ui/hero-banner";
import { HomePetals } from "@/components/ui/home-petals";
import { featuredLesson, suggestions } from "./data";
import { Activity } from "./activity";
import { Goal, Level } from "./goals";
import { ShortcutArt } from "./shortcut-art";

const shortcuts = [
  { label: "Từ vựng", index: 1 },
  { label: "Ngữ pháp", index: 2 },
  { label: "Luyện nghe", index: 0 },
  { label: "Quiz nhanh", index: 3 },
];

function Shortcuts() {
  return (
    <section className="shortcuts">
      <h2>Truy cập nhanh</h2>
      <div className="practice-rail">
        {shortcuts.map(({ label, index }, i) => (
          <Link key={label} href={index === 1 ? "/bo-tu-vung" : stepLinks[index]} className="shortcut">
            <ShortcutArt index={i} />
            {label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function Suggestions() {
  return (
    <section className="suggestions">
      <h2>Gợi ý cho bạn</h2>
      <div className="suggestion-list">
        {suggestions.map(({ title, tag, time, art, href }) => {
          const body = (
            <>
              <span className="thumb" aria-hidden="true">
                <span className={`art ${art}`} />
              </span>
              <span className="rec-caption">
                <strong>{title}</strong>
                <span className="rec-meta">
                  {tag}
                  {href ? (
                    <span>
                      <Clock3 size={14} />
                      {time} phút
                    </span>
                  ) : (
                    <span>
                      <LockKeyhole size={14} />
                      Sắp có
                    </span>
                  )}
                </span>
              </span>
            </>
          );
          return href ? (
            <Link href={href} key={art} className="rec">
              {body}
            </Link>
          ) : (
            <div className="rec" key={art}>
              {body}
            </div>
          );
        })}
      </div>
    </section>
  );
}

type Props = Pick<Lesson, "title" | "level" | "passMark"> & { example: string };

export function Dashboard({ title, level, passMark, example }: Props) {
  const { data } = useSession();
  const { count, complete } = completion(data, passMark);
  return (
    <>
      <HomePetals />
      <div className="dashboard">
      <HeroBanner>
        <div className="lesson-tag">
          {complete ? <Check size={17} /> : <BookOpen size={17} />}
          {complete ? "Đã hoàn thành" : "Đang học"}
          <span>JLPT {level}</span>
        </div>
        <h2>{title}</h2>
        <p className="hero-phrase" lang="ja">
          {example}
        </p>
        <div className="hero-progress tabular">
          <div className="milestones" aria-hidden="true">
            {Array.from({ length: featuredLesson.requiredSteps }, (_, i) => (
              <i key={i} data-done={i < count} />
            ))}
          </div>
          {count}/{featuredLesson.requiredSteps} bước
        </div>
        <Link className={buttonVariants()} href={complete ? stepLinks[0] : lessonPath}>
          <Play size={16} fill="currentColor" />
          {complete ? "Học lại" : "Tiếp tục học"}
        </Link>
      </HeroBanner>
      <Goal complete={complete} />
      <div className="learning">
        <Shortcuts />
        <Suggestions />
      </div>
      <div className="insights">
        <Activity />
        <Level complete={complete} level={level} />
      </div>
      </div>
    </>
  );
}
