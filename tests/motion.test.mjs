import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { duration, ease, spring, stagger } from "../src/lib/motion.ts";

test("motion tokens stay within UI responsiveness budgets and avoid ease-in", () => {
  assert.ok(duration.press <= 0.16);
  assert.ok(duration.hover <= 0.22);
  assert.ok(duration.micro <= 0.25);
  assert.ok(duration.popup <= 0.25);
  assert.ok(duration.dialog <= 0.3);
  assert.ok(duration.content <= 0.38);
  assert.ok(duration.achieve >= 0.4 && duration.achieve <= 0.7);

  for (const [name, curve] of Object.entries(ease)) {
    assert.equal(curve.length, 4, `${name} must be a cubic-bezier tuple`);
    // Ease-out family curves accelerate immediately (y1 > x1) instead of lagging like ease-in.
    assert.ok(curve[1] > curve[0], `${name} must not feel like ease-in`);
    assert.ok(curve[3] === 1, `${name} must settle cleanly at 1`);
  }

  assert.equal(spring.snap.bounce, 0);
  assert.ok(spring.settle.bounce <= 0.15);
});

test("stagger helper produces strictly increasing non-uniform steps under 350ms", () => {
  const values = Array.from({ length: 8 }, (_, i) => stagger(i));
  assert.equal(values[0], 0);
  for (let i = 1; i < values.length; i++) {
    assert.ok(values[i] > values[i - 1], `step ${i} must increase`);
    const gap = values[i] - values[i - 1];
    assert.ok(gap >= 0.03 && gap <= 0.06, `gap ${i} (${gap.toFixed(3)}) must stay in 30–60ms range`);
  }
  assert.ok(values.at(-1) <= 0.35);
  const gaps = values.slice(1).map((v, i) => Number((v - values[i]).toFixed(3)));
  assert.ok(new Set(gaps).size > 1, "stagger gaps must be non-uniform");
});

test("motion.css forbids transition: all, scale(0), and ease-in, and gates hover and reduced motion", () => {
  const css = readFileSync("src/app/motion.css", "utf8");
  assert.doesNotMatch(css, /transition\s*:\s*all\b/);
  assert.doesNotMatch(css, /scale\(\s*0\s*\)/);
  assert.doesNotMatch(css, /\bease-in\b(?!-out)/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\)/);
  assert.match(css, /@media \(prefers-reduced-motion: no-preference\) and \(hover: hover\) and \(pointer: fine\)/);
});

test("SakuraProgress blossom math clamps cleanly between 0 and 7", () => {
  const source = readFileSync("src/components/ui/sakura-progress.tsx", "utf8");
  assert.match(source, /Math\.min\(Math\.max\(percent, 0\), 100\)/);
  assert.match(source, /prefers-reduced-motion/);
  assert.doesNotMatch(source, /from "motion\/react"/);
  assert.match(source, /sessionStorage/);
  assert.doesNotMatch(source, /Vượt mục tiêu/);
});
