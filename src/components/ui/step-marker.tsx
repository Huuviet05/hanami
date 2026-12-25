"use client";

import { motion } from "motion/react";
import { usePointerMotion } from "./motion-provider";

export function StepMarker({ index, count }: { index: number; count: number }) {
  const animate = usePointerMotion();
  return (
    <motion.i
      aria-hidden="true"
      className="step-marker"
      style={{ width: `${100 / count}%` }}
      initial={false}
      animate={{ x: `${index * 100}%` }}
      transition={animate ? { type: "spring", duration: 0.26, bounce: 0 } : { duration: 0 }}
    />
  );
}
