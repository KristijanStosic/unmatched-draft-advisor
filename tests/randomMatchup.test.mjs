import test from "node:test";
import assert from "node:assert/strict";
import sets from "../src/data/sets.json" with { type: "json" };
import maps from "../src/data/matchupMaps.json" with { type: "json" };
import adventure from "../src/data/adventure.json" with { type: "json" };
import { pickAdventure, adventureMaps, mapsFor, setsWithHeroes, heroPool, isFair, fairPairs, pickOneVsOne, pickTwoVsTwo, pickMatchupMap, placements, mapGroups, chosenMaps } from "../src/lib/randomMatchup.js";

const idx = new Map();
const set = (a, b, wins, games = 20) => { idx.set(`${a}|${b}`, { games, wins }); idx.set(`${b}|${a}`, { games, wins: games - wins }); };
set("a", "b", 10);        // 50%
set("a", "c", 18);        // 90%
set("b", "c", 11);        // 55%
set("c", "d", 3, 3);      // fair rate but under 4 games
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test("sets.json: unique ids, no duplicate heroes inside a set", () => {
  assert.equal(new Set(sets.map(s => s.id)).size, sets.length);
  for (const s of sets) assert.equal(new Set(s.heroes).size, s.heroes.length);
});

test("matchupMaps spots are numbered 1..n and inside the image", () => {
  for (const m of maps) {
    m.spots.forEach((p, i) => { assert.equal(p.n, i + 1); assert.ok(p.x > 0 && p.x < m.width && p.y > 0 && p.y < m.height); });
  }
});

test("setsWithHeroes drops heroes without data and empty sets", () => {
  const r = setsWithHeroes([{ id: "x", heroes: ["a", "z"] }, { id: "y", heroes: ["z"] }], ["a"]);
  assert.deepEqual(r, [{ id: "x", heroes: ["a"] }]);
});

test("heroPool is unique and limited to the selection", () => {
  const pool = heroPool([{ heroes: ["a", "b"] }, { heroes: ["b", "c"] }], ["b", "c", "q"]);
  assert.deepEqual(pool, ["b", "c"]);
});

test("isFair uses 45-55% with at least 4 games", () => {
  assert.ok(isFair({ rate: 45, games: 4 }) && isFair({ rate: 55, games: 10 }));
  assert.ok(!isFair({ rate: 55.1, games: 10 }) && !isFair({ rate: 50, games: 3 }) && !isFair(null));
});

test("fairPairs / fair 1v1 only returns balanced matchups", () => {
  assert.deepEqual(fairPairs(["a", "b", "c", "d"], idx).map(p => p.slice(0, 2).join("")), ["ab", "bc"]);
  for (let i = 0; i < 50; i++) {
    const m = pickOneVsOne(["a", "b", "c", "d"], idx, { fair: true });
    assert.ok(isFair(m.data));
    assert.notEqual(m.a, m.b);
  }
  assert.equal(pickOneVsOne(["a", "c"], idx, { fair: true }), null);
});

test("fair 1v1 reports the rate from hero A's side", () => {
  const m = pickOneVsOne(["b", "c"], idx, { fair: true, random: seq(0, 0.9) });
  assert.equal(m.a, "c");
  assert.equal(Math.round(m.data.rate), 45);
});

test("plain 1v1 picks two different heroes; 2v2 four different heroes", () => {
  const m = pickOneVsOne(["a", "b", "c"], idx);
  assert.notEqual(m.a, m.b);
  const t = pickTwoVsTwo(["a", "b", "c", "d", "e"]);
  assert.equal(new Set([...t.a, ...t.b]).size, 4);
  assert.equal(pickTwoVsTwo(["a", "b", "c"]), null);
  assert.equal(pickOneVsOne(["a"], idx), null);
});

test("pickMatchupMap needs enough start spaces", () => {
  assert.ok(pickMatchupMap(maps, 4).spots.length >= 4);
  assert.equal(pickMatchupMap([{ id: "two", spots: [{ n: 1 }, { n: 2 }] }], 4), null);
  assert.equal(pickMatchupMap([{ id: "two", spots: [{ n: 1 }, { n: 2 }] }], 2).id, "two");
});

test("placements: 1v1 uses spots 1-2, 2v2 alternates teams by turn order", () => {
  assert.deepEqual(placements({ a: "x", b: "y" }, "1v1").map(p => [p.n, p.slug]), [[1, "x"], [2, "y"]]);
  assert.deepEqual(placements({ a: ["a1", "a2"], b: ["b1", "b2"] }, "2v2").map(p => p.slug), ["a1", "b1", "a2", "b2"]);
});

test("adventure maps: only boards with a villain space and enough minion spaces", () => {
  const adv = adventureMaps(maps);
  assert.deepEqual(adv.map(m => m.id).sort(), ["mcminnville", "new-york-city", "point-pleasant", "technodrome"]);
  for (const m of adv) assert.equal(m.minionSpots.length, { mcminnville: 4, "point-pleasant": 5, "new-york-city": 4, technodrome: 5 }[m.id]);
});

test("adventure-only boards are not offered for versus games", () => {
  assert.ok(['mcminnville','point-pleasant'].every(id => mapsFor(maps, 4).some(m => m.id === id)));
  assert.ok(adventureMaps(maps).every(m => m.adventure));
  assert.ok(mapsFor(maps, 4).length >= 20);
});

test("every map has start spaces 1..n inside the image", () => {
  assert.ok(maps.length >= 36);
  assert.ok(maps.every(m => m.spots.length === 2 || m.spots.length === 4));
});

test("adventure: one minion per player, distinct, next to the villain", () => {
  const pool = ["a", "b", "c", "d", "e"];
  for (let players = 1; players <= 4; players++) {
    for (let i = 0; i < 30; i++) {
      const r = pickAdventure({ pool, players, villains: adventure.villains, minions: adventure.minions, maps });
      assert.equal(r.heroes.length, players);
      assert.equal(new Set(r.heroes).size, players);
      assert.equal(r.minions.length, players);
      assert.equal(new Set(r.minions.map(m => m.id)).size, players);
      assert.equal(new Set(r.minions.map(m => `${m.x},${m.y}`)).size, players);
      assert.ok(r.map.villain);
      for (const m of r.minions) assert.ok(r.map.minionSpots.some(s => s.x === m.x && s.y === m.y));
    }
  }
});

test("adventure needs enough heroes and rejects invalid player counts", () => {
  const base = { villains: adventure.villains, minions: adventure.minions, maps };
  assert.equal(pickAdventure({ ...base, pool: ["a"], players: 2 }), null);
  assert.equal(pickAdventure({ ...base, pool: ["a", "b", "c", "d", "e"], players: 5 }), null);
  assert.equal(pickAdventure({ ...base, pool: ["a"], players: 0 }), null);
});

test("adventure data: 4 villains and 12 minions from the two Adventures sets", () => {
  assert.equal(adventure.villains.length, 4);
  assert.equal(adventure.minions.length, 12);
  assert.equal(new Set([...adventure.villains, ...adventure.minions].map(x => x.id)).size, 16);
});

test("adventure: each villain only appears on its own map", () => {
  const home = { shredder: "new-york-city", krang: "technodrome", "martian-invader": "mcminnville", mothman: "point-pleasant" };
  const pool = ["a", "b", "c", "d"];
  const seen = new Set();
  for (let i = 0; i < 80; i++) {
    const r = pickAdventure({ pool, players: 2, villains: adventure.villains, minions: adventure.minions, maps });
    assert.equal(r.map.id, home[r.villain.id]);
    seen.add(r.villain.id);
  }
  assert.equal(seen.size, 4);
});

test("mapGroups groups maps by set and chosenMaps filters the pool", () => {
  const sets = [{ id: "s1", name: "One" }, { id: "s2", name: "Two" }, { id: "s3", name: "Empty" }];
  const maps = [{ id: "a", setId: "s1" }, { id: "b", setId: "s2" }, { id: "c", setId: "s1" }];
  assert.deepEqual(mapGroups(sets, maps).map((g) => [g.id, g.heroes]), [["s1", ["a", "c"]], ["s2", ["b"]]]);
  assert.deepEqual(chosenMaps(maps, new Set(["b", "c"])).map((m) => m.id), ["b", "c"]);
});
