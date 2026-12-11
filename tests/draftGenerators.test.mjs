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

import { customMap, withCustomMatchup, DEFAULT_SETTINGS, defaultSettings } from "../src/lib/draftScoring.js";
import { createContext, tallyRosters } from "../src/lib/draftGenerators.js";

test("custom matchups replace the loaded data in both directions", () => {
  const list = withCustomMatchup([], { a: "h0", b: "h1", wr: 70, games: 40 });
  const custom = createScorer(index, DEFAULT_SETTINGS, customMap(list));
  assert.deepEqual(custom.getWr("h0", "h1"), { wr: 70, games: 40 });
  assert.deepEqual(custom.getWr("h1", "h0"), { wr: 30, games: 40 });
  assert.notEqual(custom.loadedWr("h0", "h1").wr, 70);
  // a reversed save replaces the earlier pair; games may be empty
  const again = withCustomMatchup(list, { a: "h1", b: "h0", wr: 55, games: null });
  assert.equal(again.length, 1);
  assert.equal(createScorer(index, DEFAULT_SETTINGS, customMap(again)).matchupPoints(55, null, "linear"), 0.5);
  assert.throws(() => withCustomMatchup([], { a: "h0", b: "h0", wr: 50, games: 1 }), /different/);
  assert.throws(() => withCustomMatchup([], { a: "h0", b: "h1", wr: 101, games: 1 }), /between/);
  assert.throws(() => withCustomMatchup([], { a: "h0", b: "h1", wr: 50, games: -1 }), /Games/);
});

test("settings change the maths and defaults stay untouched", () => {
  const s = defaultSettings();
  s.criteria[0].pts = 5;
  assert.equal(createScorer(index, s).matchupPoints(65, 20, "tiers"), 5);
  assert.equal(DEFAULT_SETTINGS.criteria[0].pts, 1);
  s.linearPpPerPoint = 20;
  assert.equal(createScorer(index, s).matchupPoints(70, 5, "linear"), 0.5);
});

test("tallyRosters counts every picked hero", () => {
  const counts = Object.fromEntries(heroes.map((h) => [h, 0]));
  tallyRosters(GENERATORS[5], createContext(scorer, heroes, 4, seeded(5)), 50, counts);
  assert.equal(Object.values(counts).reduce((a, b) => a + b), 200);
});

test("mandatory heroes are always in the roster, the rest comes from the pool", () => {
  const pool = ["h1", "h2", "h3", "h4", "h5", "h6", "h7", "h8"];
  for (const g of GENERATORS) {
    for (let i = 0; i < 20; i++) {
      const { scored } = generateRoster({ generator: g.name, count: 4, pool: pool.slice(2), mandatory: ["h1", "h2"], scorer });
      const slugs = scored.map((s) => s.hero);
      assert.ok(slugs.includes("h1") && slugs.includes("h2"), g.name);
      assert.equal(new Set(slugs).size, 4);
    }
  }
  assert.throws(() => generateRoster({ generator: "Pure random", count: 2, pool, mandatory: ["h1", "h2", "h3"], scorer }), /Too many mandatory/);
});
