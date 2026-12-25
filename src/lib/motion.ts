/**
 * Token chuyển động dùng chung cho Motion for React. Giá trị khớp biến CSS
 * trong `src/app/globals.css` và `src/app/motion.css` (giây thay cho mili giây).
 */
export const duration = {
  press: 0.1,
  hover: 0.18,
  micro: 0.2,
  popup: 0.2,
  dialog: 0.26,
  content: 0.3,
  achieve: 0.56,
} as const;

export const ease = {
  out: [0.23, 1, 0.32, 1],
  soft: [0.22, 1, 0.36, 1],
  expo: [0.16, 1, 0.3, 1],
} as const;

/** Lò xo ít nảy: chạm, trả về vị trí cũ, lật thẻ. */
export const spring = {
  snap: { type: "spring", duration: 0.26, bounce: 0 },
  settle: { type: "spring", duration: 0.4, bounce: 0.08 },
  flip: { type: "spring", stiffness: 340, damping: 34, mass: 0.85 },
  back: { type: "spring", stiffness: 420, damping: 36 },
} as const;

/** Độ trễ không đều (30–60 ms) để một nhóm hiện lần lượt, không đều như máy. */
export function stagger(index: number, base = 0) {
  const steps = [0, 0.04, 0.085, 0.12, 0.17, 0.21, 0.26, 0.3];
  return base + (steps[Math.min(index, steps.length - 1)] ?? 0.3);
}
