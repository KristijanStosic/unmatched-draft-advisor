import test from "node:test";
import assert from "node:assert/strict";
import { mapSpaces, mapSpaceIds, SPACE_RADIUS } from "../src/lib/mapSpaces.js";
import maps from "../src/data/matchupMaps.json" with { type: "json" };

test("every map has spaces data", () => {
  assert.deepEqual(mapSpaceIds().sort(), maps.map((m) => m.id).sort());
});

test("computed centers equal the published ones and the numbers in matchupMaps.json", () => {
  for (const map of maps) {
    const m = mapSpaces(map.id);
    assert.equal(m.spaces.length, map.info.spaces, `${map.id} spaces`);
    assert.equal(Object.keys(m.zones).length, map.info.zones, `${map.id} zones`);
    assert.equal(m.moveRadius, map.info.moveCenter, `${map.id} move center`);
    assert.equal(m.rangedRadius, map.info.rangedCenter, `${map.id} ranged center`);
    assert.deepEqual(m.meleeCenter, m.published.melee, `${map.id} melee center spaces`);
    assert.deepEqual(m.rangedCenter, m.published.ranged, `${map.id} ranged center spaces`);
  }
});

test("circles lie on the picture and every space can be reached", () => {
  for (const map of maps) {
    const m = mapSpaces(map.id);
    const ratio = m.width / map.width;
    assert.ok(Math.abs(m.height / ratio - map.height) < 2, `${map.id} picture ratio`);
    for (const s of m.spaces) {
      assert.ok(s.x >= 0 && s.x <= m.width && s.y >= 0 && s.y <= m.height, `${map.id} space ${s.n} inside`);
      assert.ok(s.zones.length >= 1, `${map.id} space ${s.n} has a zone`);
      assert.ok(Number.isFinite(m.steps(m.starts[0], s.n)), `${map.id} space ${s.n} reachable`);
    }
    for (const n of m.starts) assert.ok(n >= 1 && n <= m.spaces.length);
  }
  assert.equal(SPACE_RADIUS, 63);
});

test("distances: symmetric moves, ranged never longer than moves", () => {
  const m = mapSpaces("azuchi-castle");
  assert.equal(m.steps(1, 1), 0);
  assert.equal(m.steps(1, 2), 1);
  for (const a of [1, 10, 29]) for (const b of [3, 15, 31]) {
    assert.equal(m.steps(a, b), m.steps(b, a));
    assert.ok(m.ranged(a, b) <= m.steps(a, b));
  }
});

test("one-way moves and passages", () => {
  const k = mapSpaces("kaer-morhen");
  assert.ok(k.steps(1, 20) === 1 && k.steps(20, 1) > 1, "space 1 only leads to 20");
  const b = mapSpaces("baskerville-manor");
  assert.equal(b.steps(1, 28), 1, "passage 1 -> 28");
  assert.equal(b.steps(6, 17), 1);
});

test("every zone has a color and a readable name", async () => {
  const { zoneLabel } = await import("../src/lib/mapSpaces.js");
  for (const map of maps) {
    const m = mapSpaces(map.id);
    assert.deepEqual(Object.keys(m.zoneColors).sort(), Object.keys(m.zones).sort(), map.id);
    for (const c of Object.values(m.zoneColors)) assert.match(c, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(zoneLabel("zone3"), "Zone 3");
  assert.equal(zoneLabel("green-light"), "Green light");
  assert.equal(zoneLabel("brown-ligt"), "Brown light");
});
