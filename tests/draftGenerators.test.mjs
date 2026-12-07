import test from "node:test";
import assert from "node:assert/strict";
import { createScorer } from "../src/lib/draftScoring.js";
import { GENERATORS, generateRoster, splitTiers } from "../src/lib/draftGenerators.js";

const heroes = Array.from({ length: 12 }, (_, i) => `h${i}`);
const index = new Map();
heroes.forEach((a, i) => heroes.forEach((b, j) => {
  if (i !== j) { const games = 10 + ((i * 7 + j * 3) % 20); index.set(`${a}|${b}`, { games, wins: Math.round(games * (0.3 + ((i * 5 + j * 11) % 40) / 100)) }); }
}));
const scorer = createScorer(index);
const seeded = (seed = 1) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);

test("scoring: tiers and linear", () => {
  assert.equal(scorer.matchupPoints(65, 20, "tiers"), 1);
  assert.equal(scorer.matchupPoints(50, 20, "tiers"), 0.5);
  assert.equal(scorer.matchupPoints(40, 20, "tiers"), -1);
  assert.equal(scorer.matchupPoints(65, 3, "tiers"), 0);
  assert.equal(scorer.matchupPoints(60, 5, "linear"), 1 * 0.5);
});

test("every generator returns distinct heroes of the pool", () => {
  for (const g of GENERATORS) {
    const { scored, scoring } = generateRoster({ generator: g.name, count: 8, pool: heroes, scorer, random: seeded(3) });
    assert.equal(scored.length, 8, g.name);
    assert.equal(new Set(scored.map((s) => s.hero)).size, 8, g.name);
    assert.equal(scoring, g.scoring);
    assert.ok(scored.every((s) => heroes.includes(s.hero)));
    assert.ok(scored.every((s, i) => i === 0 || scored[i - 1].points >= s.points));
  }
});

test("Sale's generator is more balanced than a random roster on average", () => {
  const rnd = seeded(9);
  const avg = (name) => Array.from({ length: 20 }, () => generateRoster({ generator: name, count: 8, pool: heroes, scorer, random: rnd }).spread).reduce((a, b) => a + b) / 20;
  assert.ok(avg("Sale's generator") < avg("Pure random"));
});

test("errors for bad input", () => {
  assert.throws(() => generateRoster({ generator: "Pure random", count: 20, pool: heroes, scorer }), /Not enough/);
  assert.throws(() => generateRoster({ generator: "nope", count: 4, pool: heroes, scorer }), /Unknown/);
});

test("splitTiers: even split, extras to higher tiers, labels, alphabetical", () => {
  const scored = ["d", "c", "b", "a", "e"].map((hero, i) => ({ hero, points: 5 - i }));
  const t = splitTiers(scored, 2);
  assert.deepEqual(t.map((x) => x.label), ["Upper Tier", "Lower Tier"]);
  assert.deepEqual(t[0].heroes.map((h) => h.hero), ["b", "c", "d"]);
  assert.deepEqual(t[1].heroes.map((h) => h.hero), ["a", "e"]);
  assert.deepEqual(splitTiers(scored, 3).map((x) => x.label), ["Upper Tier", "Middle Tier", "Lower Tier"]);
  assert.equal(splitTiers(scored, 9).length, 5);
  assert.deepEqual(splitTiers(scored, 4).map((x) => x.label), ["Tier 1", "Tier 2", "Tier 3", "Tier 4"]);
  assert.deepEqual(splitTiers(scored, 2, true)[0].heroes.map((h) => h.hero), ["d", "c", "b"]);
});
