import { useEffect, useRef } from "react";

const MAX_TILT = 15;  // degrees at the very edge of the card
const SCALE = 1.12;

/**
 * Wraps a card: on hover it grows a little and tilts in 3D towards the mouse pointer (like the cards on the-unmatched.club).
 * Touch screens have no hover, so they are left alone, and so are people who asked for reduced motion.
 * The outer box never moves, so the pointer position stays stable while the inner one is tilted.
 */
export default function TiltCard({ children }) {
  const outer = useRef(null);
  const inner = useRef(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tilt = (e) => {
    if (e.pointerType === "touch" || reduced() || !outer.current || !inner.current) return;
    const r = outer.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (inner.current) inner.current.style.transform = `perspective(700px) rotateX(${(-y * 2 * MAX_TILT).toFixed(2)}deg) rotateY(${(x * 2 * MAX_TILT).toFixed(2)}deg) scale(${SCALE})`;
    });
  };

  const reset = () => {
    cancelAnimationFrame(frame.current);
    if (inner.current) inner.current.style.transform = "";
  };

  return (
    <div ref={outer} onPointerEnter={tilt} onPointerMove={tilt} onPointerLeave={reset} onPointerCancel={reset} className="group relative hover:z-20">
      <div ref={inner} className="transition-transform duration-150 ease-out will-change-transform">{children}</div>
    </div>
  );
}
