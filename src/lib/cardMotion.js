// ── Card movement animation (FLIP) ──────────────────────────────────────────
// When a card goes to the discard pile (the end of the list) or comes back, the cards are
// re-ordered instantly by the layout. We remember where every card was before the change and
// slide each one from there to its new place; the card you tapped lifts slightly on the way.
export const prefersReducedMotion = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

export function readPositions(grid) {
  const positions = new Map();
  for (const el of grid.children) {
    if (el.dataset.flipId) positions.set(el.dataset.flipId, { x: el.offsetLeft, y: el.offsetTop });
  }
  return positions;
}

export function animateLayout(grid, { actedId, positions }) {
  if (prefersReducedMotion()) return;
  for (const el of grid.children) {
    const id = el.dataset.flipId;
    const before = id && positions.get(id);
    if (!before || typeof el.animate !== "function") continue;
    const dx = before.x - el.offsetLeft;
    const dy = before.y - el.offsetTop;
    const acted = id === actedId;

    if (!dx && !dy) {
      // A copy was played or returned but the card stays in place: a small "press" feedback.
      if (acted) {
        el.animate(
          [{ transform: "scale(1)" }, { transform: "scale(0.95)" }, { transform: "scale(1)" }],
          { duration: 240, easing: "ease-out" },
        );
      }
      continue;
    }

    const duration = Math.round(Math.min(700, 320 + Math.hypot(dx, dy) * 0.35));
    const easing = "cubic-bezier(0.22, 1, 0.36, 1)";
    if (acted) {
      el.style.zIndex = "30"; // keep the moving card above the others
      const animation = el.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(1)`, boxShadow: "0 0 0 rgba(0,0,0,0)" },
          { transform: `translate(${dx * 0.5}px, ${dy * 0.5}px) scale(1.1)`, boxShadow: "0 18px 36px rgba(0,0,0,0.5)", offset: 0.5 },
          { transform: "translate(0px, 0px) scale(1)", boxShadow: "0 0 0 rgba(0,0,0,0)" },
        ],
        { duration, easing },
      );
      const done = () => { el.style.zIndex = ""; };
      animation.addEventListener("finish", done);
      animation.addEventListener("cancel", done);
    } else {
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0px, 0px)" }],
        { duration: Math.round(duration * 0.9), easing },
      );
    }
  }
}
