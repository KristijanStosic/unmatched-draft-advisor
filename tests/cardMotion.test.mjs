import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { animateLayout, readPositions } from "../src/lib/cardMotion.js";

// Minimal stand-ins for DOM elements: position, dataset, style, animate().
function card(id, x, y, { canAnimate = true } = {}) {
  const el = { dataset: { flipId: id }, offsetLeft: x, offsetTop: y, style: {}, calls: [], listeners: {} };
  if (canAnimate) {
    el.animate = (frames, options) => {
      el.calls.push({ frames, options });
      return { addEventListener: (type, fn) => { el.listeners[type] = fn; } };
    };
  }
  return el;
}
const grid = (...children) => ({ children });

afterEach(() => { delete globalThis.window; });

test("readPositions records the layout position of every card", () => {
  const positions = readPositions(grid(card("a", 10, 20), card("b", 110, 20), { dataset: {} }));
  assert.deepEqual([...positions], [["a", { x: 10, y: 20 }], ["b", { x: 110, y: 20 }]]);
});

test("a card that moved slides from its old spot; the tapped card lifts and is raised", () => {
  const tapped = card("a", 300, 400);   // now at the end of the list
  const other = card("b", 0, 0);        // shifted into the gap
  animateLayout(grid(tapped, other), { actedId: "a", positions: new Map([["a", { x: 0, y: 0 }], ["b", { x: 100, y: 0 }]]) });

  const [lift] = tapped.calls;
  assert.equal(lift.frames[0].transform, "translate(-300px, -400px) scale(1)");
  assert.equal(lift.frames[1].transform, "translate(-150px, -200px) scale(1.1)");
  assert.equal(lift.frames[2].transform, "translate(0px, 0px) scale(1)");
  assert(lift.options.duration >= 320 && lift.options.duration <= 700);
  assert.equal(tapped.style.zIndex, "30");
  tapped.listeners.finish();
  assert.equal(tapped.style.zIndex, "");

  const [slide] = other.calls;
  assert.equal(slide.frames[0].transform, "translate(100px, 0px)");
  assert.equal(slide.frames[1].transform, "translate(0px, 0px)");
  assert.equal(other.style.zIndex, undefined);
});

test("a tapped card that stays in place gets a small press pulse, others stay still", () => {
  const tapped = card("a", 0, 0);
  const idle = card("b", 100, 0);
  animateLayout(grid(tapped, idle), { actedId: "a", positions: new Map([["a", { x: 0, y: 0 }], ["b", { x: 100, y: 0 }]]) });
  assert.equal(tapped.calls.length, 1);
  assert.equal(tapped.calls[0].frames[1].transform, "scale(0.95)");
  assert.equal(idle.calls.length, 0);
});

test("no animation with reduced motion, for new cards, or without the Web Animations API", () => {
  const positions = new Map([["a", { x: 50, y: 0 }]]);
  globalThis.window = { matchMedia: () => ({ matches: true }) };
  const reduced = card("a", 0, 0);
  animateLayout(grid(reduced), { actedId: "a", positions });
  assert.equal(reduced.calls.length, 0);

  globalThis.window = { matchMedia: () => ({ matches: false }) };
  const fresh = card("new", 0, 0);
  const plain = card("a", 0, 0, { canAnimate: false });
  animateLayout(grid(fresh, plain), { actedId: null, positions });
  assert.equal(fresh.calls.length, 0);
});
