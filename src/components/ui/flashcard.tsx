"use client";
import { useEffect, useSyncExternalStore } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useIsPresent,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "motion/react";
import { ease, spring } from "@/lib/motion";

type FlashcardProps = {
  /** Đổi khi sang thẻ khác: dựng lại thẻ và chạy chuyển thẻ. */
  cardKey: string;
  /** `true` khi mặt sau đã được máy chủ trả về. */
  flipped: boolean;
  /** Còn thẻ khác trong hàng đợi: vẽ hai lớp thẻ phía sau. */
  stacked?: boolean;
  /** Cho phép yêu cầu lật bằng vuốt (không bận, không lỗi). */
  canFlip?: boolean;
  /** Vuốt đủ ngưỡng chỉ gọi hàm này. Không bao giờ chấm điểm. */
  onFlip?: () => void;
  front: React.ReactNode;
  /** Chỉ dựng khi mặt sau đã được phép xem. */
  back: React.ReactNode;
  label?: string;
};

const SWIPE_DISTANCE = 80;
const SWIPE_VELOCITY = 450;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribeMotion(onChange: () => void) {
  const query = reducedMotion();
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

export function Flashcard(props: FlashcardProps) {
  // Dùng cùng cấu trúc HTML với máy chủ cho lần hiển thị đầu tiên.
  const reduce = useSyncExternalStore(subscribeMotion, () => reducedMotion().matches, () => false);
  if (reduce) {
    return (
      <div className="flash-stage" data-stacked={props.stacked || undefined}>
        <div className="flash-face flash-flat" aria-label={props.label} aria-live="polite">
          {props.flipped ? props.back : props.front}
        </div>
      </div>
    );
  }
  return (
    <div className="flash-stage" data-stacked={props.stacked || undefined} data-flipped={props.flipped || undefined}>
      {props.stacked && <span className="flash-under" aria-hidden="true" />}
      <AnimatePresence initial={false}>
        <FlashcardBody key={props.cardKey} {...props} />
      </AnimatePresence>
    </div>
  );
}

function FlashcardBody({ flipped, canFlip = true, onFlip, front, back, label }: FlashcardProps) {
  const present = useIsPresent();
  const rotateY = useMotionValue(flipped ? 180 : 0);
  const x = useMotionValue(0);
  const tilt = useTransform(x, [-180, 0, 180], [-5, 0, 5]);
  const shadowScale = useTransform(rotateY, [0, 90, 180], [1, 0.84, 1]);
  const shadowOpacity = useTransform(rotateY, [0, 90, 180], [1, 0.5, 1]);

  useEffect(() => {
    const controls = animate(rotateY, flipped ? 180 : 0, spring.flip);
    return () => controls.stop();
  }, [flipped, rotateY]);

  function release(_: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) {
    if (!present || flipped || !canFlip || !onFlip) return;
    if (Math.abs(info.offset.x) > SWIPE_DISTANCE || Math.abs(info.velocity.x) > SWIPE_VELOCITY) onFlip();
  }

  return (
    <motion.div
      className="flash-drag"
      inert={!present}
      aria-hidden={!present || undefined}
      initial={{ opacity: 0, y: 12, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -10, scale: 0.96, transition: { duration: 0.13, ease: ease.out } }}
      transition={{ duration: 0.24, ease: ease.soft }}
      style={{ x, rotate: tilt, touchAction: "pan-y", pointerEvents: present ? "auto" : "none" }}
      drag={present && !flipped && canFlip && onFlip ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.4}
      dragMomentum={false}
      dragSnapToOrigin
      dragTransition={{ bounceStiffness: 420, bounceDamping: 36 }}
      onDragEnd={release}
    >
      <motion.span className="flash-shadow" aria-hidden="true" style={{ scaleX: shadowScale, opacity: shadowOpacity }} />
      <motion.div className="flash-flip" style={{ rotateY }} aria-label={label} aria-live="polite">
        <div className="flash-face flash-front" inert={flipped || !present} aria-hidden={flipped || !present || undefined}>
          {front}
        </div>
        <div className="flash-face flash-back" inert={!flipped || !present} aria-hidden={!flipped || !present || undefined}>
          {flipped ? back : null}
        </div>
      </motion.div>
    </motion.div>
  );
}
