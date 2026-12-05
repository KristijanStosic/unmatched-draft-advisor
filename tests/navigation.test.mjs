import test from "node:test";
import assert from "node:assert/strict";
import { PAGES, pageFor } from "../src/lib/navigation.js";

test("pageFor maps detail URLs to their menu entry", () => {
  assert.equal(pageFor("/").path, "/");
  assert.equal(pageFor("/game/heroes/alice").path, "/game/heroes");
  assert.equal(pageFor("/game/maps/").path, "/game/maps");
  assert.equal(pageFor("/tools/matchups").label, "Random Matchups");
  assert.equal(pageFor("/nope"), null);
});

test("every page path is unique", () => {
  assert.equal(new Set(PAGES.map((p) => p.path)).size, PAGES.length);
});
