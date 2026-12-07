import test from "node:test";
import assert from "node:assert/strict";
import { matchHeroNames } from "../src/lib/randomHeroes.js";

const heroes = [
  { name: "Cloak & Dagger", slug: "cloak-dagger" },
  { name: "Dr. Sattler", slug: "dr-sattler" },
  { name: "Alice", slug: "alice" },
];

test("pasted names match heroes loosely, once each, in order", () => {
  const r = matchHeroNames("1. dr sattler\r\nAlice\n- cloak and dagger\nAlice\nNobody, Alice;", heroes);
  assert.deepEqual(r.slugs, ["dr-sattler", "alice", "cloak-dagger"]);
  assert.deepEqual(r.unknown, ["Nobody"]);
  assert.deepEqual(matchHeroNames("  \n ", heroes), { slugs: [], unknown: [] });
});
