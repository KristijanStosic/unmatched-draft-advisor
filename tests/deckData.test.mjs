import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, writeFile, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildDecks, compareDeckCards, CARD_TYPES, ANY_OWNER } from "../src/data/deckModel.js";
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
    // Character filter order: hero first, "any" last, and nobody without cards.
    if (deck.characters.some(({ id }) => id === slug)) assert.equal(deck.characters[0].id, slug, `${slug}: the hero should be the first character`); // a hero without cards of its own is not listed
    const anyAt = deck.characters.findIndex(({ id }) => id === ANY_OWNER);
    assert(anyAt === -1 || anyAt === deck.characters.length - 1, `${slug}: "any" must be last`);
    assert.equal(new Set(deck.characters.map(({ id }) => id)).size, deck.characters.length, `${slug}: duplicate character`); // a character may have no cards yet (the filter only offers the ones that do)
  }
});

test("filename shortcut: name--type--copies--owner", () => {
  assert.deepEqual(parseCardFileName("bound-in-blood--defense--2.jpg"), { name: "Bound In Blood", type: "defense", copies: 2, value: null, owner: null, ignored: [] });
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

test("filename shortcut also reads the card value (v<number>)", () => {
  const info = parseCardFileName("rocket-punch--attack--2--v4--lobster-johnson.jpg");
  assert.deepEqual([info.type, info.copies, info.value, info.owner], ["attack", 2, 4, "lobster-johnson"]);
  assert.equal(parseCardFileName("no-value.jpg").value, null);
  const { decks, log } = syncDecks({ folders: { x: ["a--attack--1--v0.jpg", "b--defense--1.jpg", "c--scheme--1.jpg"] } });
  assert.equal(decks.x.cards[0].value, 0);
  assert.equal(decks.x.cards[1].value, 0); // no value in the file name: starts at 0, to be edited in decks.json
  assert.equal("value" in decks.x.cards[2], false); // schemes have no value
  assert(log.some((line) => line.includes("value starts at 0")));
});

test("inside a type, cards sort by value high to low, whoever owns them", () => {
  const raw = {
    hellboy: {
      characters: [{ id: "hellboy", name: "Hellboy" }, { id: "lobster-johnson", name: "Lobster Johnson" }],
      cards: [
        { id: "lj-6", name: "LJ Six", file: "1.jpg", type: "attack", copies: 1, value: 6, owner: "lobster-johnson" },
        { id: "hb-2", name: "HB Two", file: "2.jpg", type: "attack", copies: 1, value: 2, owner: "hellboy" },
        { id: "any-5", name: "Any Five", file: "3.jpg", type: "attack", copies: 1, value: 5, owner: "any" },
        { id: "hb-4", name: "HB Four", file: "4.jpg", type: "attack", copies: 1, value: 4, owner: "hellboy" },
        { id: "hb-0", name: "HB Zero", file: "5.jpg", type: "attack", copies: 1, value: 0, owner: "hellboy" },
        { id: "lj-2", name: "Another Two", file: "6.jpg", type: "attack", copies: 1, value: 2, owner: "lobster-johnson" },
        { id: "no-val", name: "Unvalued", file: "7.jpg", type: "attack", copies: 1, owner: "hellboy" },
        { id: "s-b", name: "Beta Scheme", file: "8.jpg", type: "scheme", copies: 1, owner: "hellboy" },
        { id: "s-a", name: "Alpha Scheme", file: "9.jpg", type: "scheme", copies: 1, owner: "hellboy" },
      ],
    },
  };
  const cards = buildDecks(raw).hellboy.cards;
  const attacks = cards.filter(({ type }) => type === "attack").sort(compareDeckCards).map(({ id }) => id);
  // ties (value 2) fall back to the title; the card without a value goes last
  assert.deepEqual(attacks, ["lj-6", "any-5", "hb-4", "lj-2", "hb-2", "hb-0", "no-val"]);
  const schemes = cards.filter(({ type }) => type === "scheme").sort(compareDeckCards).map(({ id }) => id);
  assert.deepEqual(schemes, ["s-a", "s-b"]);
});

test("real decks: values are whole numbers, and sorting keeps high value first", () => {
  for (const [slug, deck] of Object.entries(DECKS)) {
    for (const card of deck.cards) {
      assert(card.value === null || (Number.isInteger(card.value) && card.value >= 0), `${slug}/${card.id}: bad value`);
      if (card.type === "scheme") assert.equal(card.value, null, `${slug}/${card.id}: schemes have no value`);
    }
    for (const type of CARD_TYPES) {
      const list = deck.cards.filter((card) => card.type === type).sort(compareDeckCards);
      for (let i = 1; i < list.length; i++) {
        const [a, b] = [list[i - 1], list[i]];
        if (a.value !== null && b.value !== null) assert(a.value >= b.value, `${slug}: value order broken in ${type}`);
      }
    }
  }
});

test("character filter: hero, then sidekick, then Any; empty ones are hidden", () => {
  const card = (id, owner) => ({ id, name: id, file: `${id}.jpg`, type: "attack", copies: 1, value: 1, owner });
  const ids = (deck) => deck.characters.map(({ id }) => id);

  // The hero is found by slug even when the sidekick is listed first.
  const full = buildDecks({
    hellboy: {
      characters: [{ id: "lobster-johnson", name: "Lobster Johnson" }, { id: "hellboy", name: "Hellboy" }],
      cards: [card("a", "any"), card("b", "lobster-johnson"), card("c", "hellboy")],
    },
  }).hellboy;
  assert.deepEqual(ids(full), ["hellboy", "lobster-johnson", "any"]);

  // A hero without a sidekick (Liz Sherman): only her chip, no "Any" chip when there are no "any" cards.
  const solo = buildDecks({
    "liz-sherman": { characters: [{ id: "liz-sherman", name: "Liz Sherman" }], cards: [card("a", "liz-sherman"), card("b", "liz-sherman")] },
  })["liz-sherman"];
  assert.deepEqual(solo.characters, [{ id: "liz-sherman", name: "Liz Sherman" }]);

  // A listed sidekick without cards is not offered; an owner missing from "characters" is still kept.
  const odd = buildDecks({
    x: { characters: [{ id: "x", name: "X" }, { id: "ghost", name: "Ghost" }], cards: [card("a", "x"), card("b", "newcomer")] },
  }).x;
  assert.deepEqual(ids(odd), ["x", "newcomer"]);
  assert.equal(odd.characters[1].name, "Newcomer");

  // Only "any" cards: there is nothing to filter by name, the tracker hides the filter in that case.
  assert.deepEqual(ids(buildDecks({ y: { cards: [card("a", "any")] } }).y), ["any"]);
});

test("new cards get value 0 (not schemes) and every deck lists its hero as a character", () => {
  const { decks } = syncDecks({
    folders: { hellboy: ["a--attack--1.jpg", "b--scheme--1.jpg", "c--defense--2--v4.jpg"] },
    existing: { hellboy: { characters: [{ id: "hellboy", name: "Hellboy" }], cards: [{ id: "old", name: "Old", file: "a--attack--1.jpg", type: "attack", copies: 1, owner: "any" }] } },
    heroSlugs: ["hellboy"],
  });
  const byFile = Object.fromEntries(decks.hellboy.cards.map((c) => [c.file, c]));
  assert.equal(byFile["a--attack--1.jpg"].value, 0); // an old card without a value gets one too
  assert.equal(byFile["b--scheme--1.jpg"].value, undefined);
  assert.equal(byFile["c--defense--2--v4.jpg"].value, 4); // the filename shortcut still wins
  const fresh = syncDecks({ folders: { alice: ["x.jpg"] }, heroSlugs: ["alice"], heroes: { alice: { name: "Alice & The Jabberwock", sidekick: "The Jabberwock" } } });
  assert.deepEqual(fresh.decks.alice.characters, [{ id: "alice", name: "Alice & The Jabberwock" }, { id: "the-jabberwock", name: "The Jabberwock" }]);
  assert.equal(fresh.decks.alice.cards[0].value, 0);
});

test("decks.json keeps its order: new heroes and new cards go to the end", () => {
  const existing = {
    hellboy: { characters: [{ id: "hellboy", name: "Hellboy" }], cards: [{ id: "z", name: "Z", file: "z.jpg", type: "attack", copies: 1, owner: "any", value: 1 }] },
    alice: { characters: [{ id: "alice", name: "Alice" }], cards: [] },
  };
  const { decks } = syncDecks({ folders: { alice: ["b.jpg"], "abe-sapien": ["x.jpg"], hellboy: ["a.jpg", "z.jpg"], baba: ["y.jpg"] }, existing, heroSlugs: ["hellboy", "alice", "abe-sapien", "baba"] });
  assert.deepEqual(Object.keys(decks), ["hellboy", "alice", "abe-sapien", "baba"]); // the old ones first, as they were; new ones after
  assert.deepEqual(decks.hellboy.cards.map((c) => c.file), ["z.jpg", "a.jpg"]); // the new card comes after the old one even though "a" sorts first
});
