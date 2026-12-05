import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import heroes from "../src/data/heroes.json" with { type: "json" };
import sets from "../src/data/sets.json" with { type: "json" };
import adventure from "../src/data/adventure.json" with { type: "json" };
import npcs from "../src/data/npcs.json" with { type: "json" };
import maps from "../src/data/matchupMaps.json" with { type: "json" };

test("heroes.json covers every hero of every set, with a valid set", () => {
  const slugs = new Set(heroes.map(h => h.slug));
  assert.equal(slugs.size, heroes.length);
  for (const s of sets) for (const h of s.heroes) assert.ok(slugs.has(h), h);
  for (const h of heroes) assert.ok(sets.some(s => s.id === h.setId), h.slug);
  for (const h of heroes.filter(h => h.hp != null)) assert.ok(h.hp > 0 && h.move > 0 && /^(Melee|Range)$/.test(h.attack), h.slug);
});
test("villains and minions: data, images and maps line up", () => {
  for (const kind of ["villains", "minions"]) {
    assert.deepEqual(npcs[kind].map(n => n.id).sort(), adventure[kind].map(n => n.id).sort());
    for (const n of adventure[kind]) assert.ok(fs.existsSync(new URL(`../public/adventure/${kind}/${n.id}.jpg`, import.meta.url)), n.id);
  }
  for (const v of adventure.villains) assert.ok(maps.some(m => m.id === v.map && m.adventure), v.id);
  for (const v of npcs.villains) assert.equal(v.hpByPlayers.length, 4);
});
