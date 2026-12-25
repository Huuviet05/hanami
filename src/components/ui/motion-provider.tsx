"use client";

import { MotionConfig } from "motion/react";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const PointerMotion = createContext(false);

export function usePointerMotion() {
  return useContext(PointerMotion);
}

export function MotionProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function sync() {
      setEnabled(root.hasAttribute("data-pointer") && !reduced.matches);
    }
    function pointer() {
      root.dataset.pointer = "true";
      sync();
    }
    function keyboard() {
      delete root.dataset.pointer;
      sync();
    }
    reduced.addEventListener("change", sync);
    document.addEventListener("pointerdown", pointer, true);
    document.addEventListener("keydown", keyboard, true);
    return () => {
      reduced.removeEventListener("change", sync);
      document.removeEventListener("pointerdown", pointer, true);
      document.removeEventListener("keydown", keyboard, true);
      delete root.dataset.pointer;
    };
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <PointerMotion.Provider value={enabled}>{children}</PointerMotion.Provider>
    </MotionConfig>
  );
}
