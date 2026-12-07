import test from "node:test";
import assert from "node:assert/strict";
import { generateTiers, shuffle } from "../src/lib/heroTiers.js";

const pool = Array.from({ length: 40 }, (_, i) => ({ slug: `h${i}`, name: `Hero ${String(i).padStart(2, "0")}` }));

test("draws players x 2 different heroes and splits them evenly", () => {
  const { tiers, drawn, wanted } = generateTiers({ pool, players: 10, tierCount: 2 });
  assert.equal(wanted, 20);
  assert.equal(drawn, 20);
  assert.deepEqual(tiers.map((t) => t.heroes.length), [10, 10]);
  assert.deepEqual(tiers.map((t) => t.name), ["Tier A", "Tier B"]);
  assert.equal(new Set(tiers.flatMap((t) => t.heroes.map((h) => h.slug))).size, 20);
});

test("uneven splits give the first tiers one more hero", () => {
  const { tiers } = generateTiers({ pool, players: 7, tierCount: 4 }); // 14 heroes
  assert.deepEqual(tiers.map((t) => t.heroes.length), [4, 4, 3, 3]);
});

test("a small include list draws everything it has", () => {
  const { tiers, drawn, wanted } = generateTiers({ pool: pool.slice(0, 5), players: 10, tierCount: 2 });
  assert.equal(wanted, 20);
  assert.equal(drawn, 5);
  assert.deepEqual(tiers.map((t) => t.heroes.length), [3, 2]);
});

test("never more tiers than heroes, and shuffle keeps every item", () => {
  assert.equal(generateTiers({ pool: pool.slice(0, 3), players: 5, tierCount: 9 }).tiers.length, 3);
  assert.deepEqual(shuffle([1, 2, 3, 4], () => 0.5).sort(), [1, 2, 3, 4]);
});
