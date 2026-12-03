import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildDecks, CARD_TYPES, ANY_OWNER } from "../src/data/deckModel.js";
import { syncDecks, parseCardFileName, runDeckSync } from "../scripts/syncDecks.mjs";

const DECKS = buildDecks(JSON.parse(await readFile(new URL("../src/data/decks.json", import.meta.url), "utf8")));

test("Baba Yaga deck has all local card images and the printed 30-card count", () => {
  const cards = DECKS["baba-yaga"].cards;
  assert.equal(cards.length, 16);
  assert.equal(cards.reduce((total, card) => total + card.copies, 0), 30);
  assert.equal(new Set(cards.map(({ id }) => id)).size, cards.length);
  assert(cards.every(({ image }) => existsSync(new URL(`../public/${decodeURIComponent(image)}`, import.meta.url))));
  assert.deepEqual(new Set(cards.map(({ type }) => type)), new Set(["attack", "versatile", "defense", "scheme"]));
});

test("every deck in decks.json is valid and points at real images", () => {
  for (const [slug, deck] of Object.entries(DECKS)) {
    const ids = new Set();
    for (const card of deck.cards) {
      assert(!ids.has(card.id), `${slug}: duplicate id ${card.id}`);
      ids.add(card.id);
      assert(CARD_TYPES.includes(card.type), `${slug}/${card.id}: bad type ${card.type}`);
      assert(Number.isInteger(card.copies) && card.copies >= 1, `${slug}/${card.id}: bad copies`);
      assert(deck.characters.some(({ id }) => id === card.owner), `${slug}/${card.id}: unknown owner ${card.owner}`);
      assert(existsSync(new URL(`../public/${decodeURIComponent(card.image)}`, import.meta.url)), `${slug}/${card.id}: missing image`);
    }
    assert.equal(deck.characters[0].id, ANY_OWNER);
  }
});

test("filename shortcut: name--type--copies--owner", () => {
  assert.deepEqual(parseCardFileName("bound-in-blood--defense--2.jpg"), { name: "Bound In Blood", type: "defense", copies: 2, owner: null, ignored: [] });
  const full = parseCardFileName("rocket-punch--ATTACK--3--lobster-johnson.png");
  assert.equal(full.type, "attack");
  assert.equal(full.copies, 3);
  assert.equal(full.owner, "lobster-johnson");
  const plain = parseCardFileName("just-a-card.webp");
  assert.deepEqual([plain.name, plain.type, plain.copies, plain.owner], ["Just A Card", null, null, null]);
});

test("sync adds new images, keeps manual edits, prunes removed files", () => {
  const existing = {
    hellboy: {
      characters: [{ id: "lobster-johnson", name: "Lobster Johnson" }],
      cards: [
        { id: "excalibur", name: "Excalibur (edited)", file: "excalibur.jpg", type: "attack", copies: 4, owner: "hellboy" },
        { id: "gone", name: "Gone", file: "gone.jpg", type: "attack", copies: 1, owner: "any" },
      ],
    },
  };
  const { decks, log } = syncDecks({
    folders: { hellboy: ["excalibur.jpg", "new-card--defense--2--lobster-johnson.jpg", "plain.png", "notes.txt"] },
    existing,
    heroSlugs: ["hellboy"],
  });
  const cards = decks.hellboy.cards;
  assert.deepEqual(cards.map(({ file }) => file), ["excalibur.jpg", "new-card--defense--2--lobster-johnson.jpg", "plain.png"]);
  assert.equal(cards[0].name, "Excalibur (edited)");
  assert.equal(cards[0].copies, 4);
  assert.deepEqual([cards[1].type, cards[1].copies, cards[1].owner], ["defense", 2, "lobster-johnson"]);
  assert.deepEqual([cards[2].type, cards[2].copies, cards[2].owner], ["versatile", 1, "any"]);
  assert(decks.hellboy.characters.some(({ id, name }) => id === "hellboy" && name === "Hellboy"));
  assert(decks.hellboy.characters.some(({ id, name }) => id === "lobster-johnson" && name === "Lobster Johnson"));
  assert(log.some((line) => line.includes("removed") && line.includes("gone.jpg")));
  assert(log.some((line) => line.includes("plain.png") || line.includes("Plain")));
});

test("sync repairs folder names like hell-boy and keeps the real folder for image paths", () => {
  const { decks, log } = syncDecks({ folders: { "hell-boy": ["a--attack--1.jpg"] }, heroSlugs: ["hellboy", "baba-yaga"] });
  assert(decks.hellboy);
  assert.equal(decks.hellboy.folder, "hell-boy");
  assert(log.some((line) => line.includes("hellboy")));
  const unknown = syncDecks({ folders: { nobody: ["a.jpg"] }, heroSlugs: ["hellboy"] });
  assert(unknown.log.some((line) => line.includes("does not match any hero")));
});

test("duplicate card names get unique ids", () => {
  const { decks } = syncDecks({ folders: { x: ["strike--attack--1--a.jpg", "strike--attack--1--b.jpg"] } });
  assert.deepEqual(decks.x.cards.map(({ id }) => id), ["strike", "strike-2"]);
});

test("runDeckSync writes decks.json from disk and is stable on a second run", async () => {
  const dir = await mkdtemp(join(tmpdir(), "decks-"));
  try {
    await mkdir(join(dir, "public", "decks", "hellboy"), { recursive: true });
    await mkdir(join(dir, "public", "data"), { recursive: true });
    await writeFile(join(dir, "public", "data", "hero-win-rates-unmatched.csv"), "Game System,Hero,Hero Slug\nx,Hellboy,hellboy\n");
    await writeFile(join(dir, "public", "decks", "hellboy", "excalibur--attack--1.jpg"), "x");
    const first = await runDeckSync({ root: dir, quiet: true });
    assert.equal(first.changed, true);
    const json = JSON.parse(await readFile(join(dir, "src", "data", "decks.json"), "utf8"));
    assert.equal(json.hellboy.cards[0].name, "Excalibur");
    await writeFile(join(dir, "public", "decks", "hellboy", "second--scheme--2--lobster-johnson.jpg"), "x");
    const second = await runDeckSync({ root: dir, quiet: true });
    assert.equal(second.changed, true);
    assert.equal(second.decks.hellboy.cards.length, 2);
    assert.equal((await runDeckSync({ root: dir, quiet: true })).changed, false);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
