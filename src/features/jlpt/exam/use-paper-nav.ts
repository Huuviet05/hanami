import { useLayoutEffect, useRef, useState } from "react";
import { jumpTo } from "./written-paper";

// Scrolling updates the navigator locally. Only explicit actions write to the timed sheet.
export function usePaperNav(first: number, resume: number, listening: boolean) {
  const [active, setActive] = useState(resume);
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const node = root.current;
    const bar = timer.current;
    if (!node || !bar) return;
    const observer = new ResizeObserver(() => {
      node.style.setProperty("--timer-height", bar.offsetHeight + "px");
    });
    observer.observe(bar);
    node.style.setProperty("--timer-height", bar.offsetHeight + "px");
    if (listening) return () => observer.disconnect();

    const questions = Array.from(node.querySelectorAll<HTMLElement>("[data-question]"));
    if (resume !== first) jumpTo("question-" + resume);
    let frame = 0;
    function measure() {
      frame = 0;
      const edge = bar!.getBoundingClientRect().bottom + 60;
      const row = questions.find(q => q.getBoundingClientRect().bottom > edge);
      if (row) setActive(Number(row.dataset.question));
    }
    function request() {
      if (!frame) frame = requestAnimationFrame(measure);
    }
    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    return () => {
      window.removeEventListener("scroll", request);
      window.removeEventListener("resize", request);
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [first, listening, resume]);

  return { root, timer, active, setActive };
}
