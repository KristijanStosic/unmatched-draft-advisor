import test from "node:test";
import assert from "node:assert/strict";
import { findSidekickImages, sidekickKey } from "../src/lib/sidekicks.js";
import { buildSidekickManifest } from "../scripts/syncSidekicks.mjs";
import heroes from "../src/data/heroes.json" with { type: "json" };
import manifest from "../src/data/sidekickImages.json" with { type: "json" };

test("manifest groups numbered portraits and keeps single ones", () => {
  const m = buildSidekickManifest(["culper-spy-2.jpg", "culper-spy-1.jpg", "bess.jpg", "notes.txt", "squirrel-10.jpg", "squirrel-2.jpg"]);
  assert.deepEqual(m, { bess: ["bess.jpg"], "culper-spy": ["culper-spy-1.jpg", "culper-spy-2.jpg"], squirrel: ["squirrel-2.jpg", "squirrel-10.jpg"] });
});

test("sidekick names map to their portraits", () => {
  assert.equal(sidekickKey("April O'Neil"), "april-oneil");
  const m = { "culper-spy": ["a", "b", "c"], harpy: ["h1"], jackalope: ["j"], "bebop-rocksteady": ["br"], "doc-holliday": ["d"], "bprd-agent": ["x"], wendy: ["w"] };
  assert.equal(findSidekickImages("Culper Spy", m).length, 3);
  assert.deepEqual(findSidekickImages("Harpies", m), ["h1"]);
  assert.deepEqual(findSidekickImages("The Jackalope", m), ["j"]);
  assert.deepEqual(findSidekickImages("Bebop & Rocksteady", m), ["br"]);
  assert.deepEqual(findSidekickImages("Doc Holliday", m), ["d"]);
  assert.deepEqual(findSidekickImages("B.P.R.D. Agents", m), ["x"]);
  assert.deepEqual(findSidekickImages("B.P.R.D. Agent", m), ["x"]);
  assert.equal(sidekickKey("B.P.R.D. Agents"), "bprd-agents");
  assert.deepEqual(findSidekickImages("Wendy the Welder", m), ["w"]);
  assert.deepEqual(findSidekickImages("Nobody", m), []);
});

test("every sidekick in heroes.json has a portrait", () => {
  const missing = heroes.filter((h) => h.sidekick && !findSidekickImages(h.sidekick.name, manifest).length).map((h) => h.sidekick.name);
  assert.deepEqual(missing, []);
});

test("sidekick labels carry the number of figures", async () => {
  const { sidekickLabel } = await import("../src/lib/sidekicks.js");
  assert.equal(sidekickLabel("Outlaws", 4), "4 Outlaws");
  assert.equal(sidekickLabel("Red Rider", 4), "4 Red Riders");
  assert.equal(sidekickLabel("Squirrel", 8), "8 Squirrels");
  assert.equal(sidekickLabel("Culper Spy", 3), "3 Culper Spies");
  assert.equal(sidekickLabel("Wolf", 2), "2 Wolves");
  assert.equal(sidekickLabel("The Sisters", 3), "3 Sisters");
  assert.equal(sidekickLabel("B.P.R.D. Agents", 3), "3 B.P.R.D. Agents");
  assert.equal(sidekickLabel("B.P.R.D. Agent", 3), "3 B.P.R.D. Agents");
  assert.equal(sidekickLabel("The Hand", 4), "4× The Hand");
  assert.equal(sidekickLabel("Merlin", 1), "Merlin");
});
