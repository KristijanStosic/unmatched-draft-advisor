// Keeps src/data/decks.json in sync with the card images in public/decks/<hero-slug>/.
//
//  * decks.json is the source of truth (like maps.json): edit it by hand to set
//    copies, type, owner (which character a card belongs to) or a nicer name.
//  * New images are added automatically with sensible defaults; existing entries,
//    including your manual edits, are never overwritten.
//  * Entries whose image no longer exists are removed.
//  * Every new card gets "value": 0 (not schemes) for you to fill in, and every hero gets a "characters" list
//    (the hero first, and for a new deck also its sidekick) where you write who the heroes and sidekicks are.
//
// Optional filename shortcut:  card-name--type--copies--v<value>--owner.jpg
// e.g. rocket-punch--attack--2--v4--lobster-johnson.jpg  (every part after the name is optional;
// "any" is the default owner). Scheme cards have no value.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const CARD_TYPES = ["attack", "versatile", "defense", "scheme"];
export const ANY_OWNER = "any";
const IMAGE = /\.(avif|jpe?g|png|webp)$/i;

const normalize = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const titleCase = (slug) =>
  slug
    .split("-")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");

/** "excalibur--attack--2--v6--hellboy.jpg" -> { name, type, copies, value, owner } (missing parts are null) */
export function parseCardFileName(file) {
  const [base, ...parts] = file.replace(IMAGE, "").split("--");
  const info = { name: titleCase(slugify(base)), type: null, copies: null, value: null, owner: null, ignored: [] };
  for (const part of parts.map((p) => p.trim()).filter(Boolean)) {
    if (CARD_TYPES.includes(part.toLowerCase())) info.type = part.toLowerCase();
    else if (/^[1-9]\d*$/.test(part)) info.copies = Number(part);
    else if (/^v\d+$/i.test(part)) info.value = Number(part.slice(1));
    else info.owner = slugify(part) || null;
  }
  return info;
}

/**
 * Pure sync step.
 *   folders  – { folderName: [fileNames] } as found on disk
 *   existing – the current decks.json content
 *   heroSlugs – known hero slugs, used to repair folder names such as "hell-boy" -> "hellboy"
 *   heroes   – { slug: { name, sidekick } } used to name the characters of a hero (optional)
 * Returns { decks, log } where log lists everything the user may want to review.
 */
export function syncDecks({ folders, existing = {}, heroSlugs = [], heroes = {} }) {
  const log = [];
  const decks = {};
  const knownSlugs = new Map(heroSlugs.map((slug) => [normalize(slug), slug]));

  // Heroes already in decks.json keep their place; new heroes go to the end, so the newest is at the bottom of the file.
  const placeOf = (folder) => {
    const keys = Object.keys(existing);
    const at = keys.indexOf(folder);
    if (at >= 0) return at;
    const repaired = knownSlugs.get(normalize(folder));
    const viaSlug = repaired ? keys.indexOf(repaired) : -1;
    return viaSlug >= 0 ? viaSlug : Infinity;
  };
  for (const [folder, files] of Object.entries(folders).sort(([a], [b]) => (placeOf(a) === placeOf(b) ? a.localeCompare(b) : placeOf(a) - placeOf(b)))) {
    let slug = folder;
    if (knownSlugs.size && !heroSlugs.includes(folder)) {
      const repaired = knownSlugs.get(normalize(folder));
      if (repaired) {
        log.push(`Folder "${folder}" was matched to hero "${repaired}". Rename it to "${repaired}" to avoid this note.`);
        slug = repaired;
      } else {
        log.push(`Folder "${folder}" does not match any hero slug, so its cards will not be shown.`);
      }
    }

    if (decks[slug]) {
      log.push(`Folder "${folder}" also maps to hero "${slug}", which already has a deck from another folder. Merge them into one folder.`);
      continue;
    }
    const previous = existing[slug] ?? existing[folder] ?? { cards: [] };
    const images = files.filter((file) => IMAGE.test(file)).sort();
    const byFile = new Map((previous.cards ?? []).map((card) => [card.file, card]));
    const usedIds = new Set();
    const cards = [];

    const keep = (card) => {
      let id = card.id || slugify(card.name);
      for (let n = 2; usedIds.has(id); n++) id = `${card.id || slugify(card.name)}-${n}`;
      usedIds.add(id);
      // A card always has a value to edit (schemes have none): 0 until you set it.
      const { value, ...rest } = card;
      // a scheme never has a value: the placeholder 0 is dropped when a card becomes a scheme
      cards.push(card.type === "scheme" ? { ...rest, id } : { ...card, id, ...(value === undefined ? { value: 0 } : {}) });
    };

    // Existing cards first, in their current order, so hand-edited JSON stays stable.
    for (const card of previous.cards ?? []) {
      if (images.includes(card.file)) keep(card);
      else log.push(`${slug}: removed "${card.name}" because ${card.file} no longer exists.`);
    }
    // Then newly added images (always after the cards already in the file, so the newest card is last).
    for (const file of images.filter((f) => !byFile.has(f))) {
      const info = parseCardFileName(file);
      const card = {
        name: info.name,
        file,
        type: info.type ?? "versatile",
        copies: info.copies ?? 1,
        // Card value (the big number top-left on the card). Cards are sorted by it, highest first.
        ...(info.value !== null ? { value: info.value } : (info.type ?? "versatile") !== "scheme" ? { value: 0 } : {}),
        owner: info.owner ?? ANY_OWNER,
      };
      const guessed = [
        !info.type && "type",
        !info.copies && "copies",
        info.value === null && (info.type ?? "versatile") !== "scheme" && "value",
      ].filter(Boolean);
      log.push(
        `${slug}: added "${card.name}"` + (guessed.length ? ` (default ${guessed.join(" and ")} used, check decks.json; value starts at 0)` : ""),
      );
      keep(card);
    }
    for (const card of cards) {
      if (!CARD_TYPES.includes(card.type)) log.push(`${slug}: "${card.name}" has unknown type "${card.type}".`);
      if (!Number.isInteger(card.copies) || card.copies < 1) log.push(`${slug}: "${card.name}" needs copies >= 1.`);
      if (card.value !== undefined && (!Number.isInteger(card.value) || card.value < 0))
        log.push(`${slug}: "${card.name}" has an invalid value (use a whole number, 0 or more).`);
    }
    const unvalued = cards.filter((card) => card.value === undefined && card.type !== "scheme");
    if (unvalued.length)
      log.push(`${slug}: ${unvalued.length} card(s) have no "value" yet and are sorted alphabetically at the end of their type. Add "value" in decks.json.`);

    // Characters (owners): keep hand-written labels, add any owner found on cards.
    const characters = [...(previous.characters ?? [])];
    // The hero is always listed (first); a brand new deck also gets the sidekick of the hero as a starting point to edit.
    if (!characters.some(({ id }) => id === slug)) characters.unshift({ id: slug, name: heroes[slug]?.name ?? titleCase(slug) });
    const sidekick = heroes[slug]?.sidekick;
    if (!existing[slug] && !existing[folder] && sidekick && slugify(sidekick) && !characters.some(({ id }) => id === slugify(sidekick)))
      characters.push({ id: slugify(sidekick), name: sidekick });
    for (const card of cards) {
      if (card.owner !== ANY_OWNER && !characters.some(({ id }) => id === card.owner)) {
        characters.push({ id: card.owner, name: titleCase(card.owner) });
      }
    }

    if (cards.length)
      decks[slug] = {
        // Only written when the folder name differs from the hero slug (e.g. "hell-boy").
        ...(folder !== slug ? { folder } : {}),
        ...(characters.length ? { characters } : {}),
        cards,
      };
  }
  return { decks, log };
}

async function readFolders(decksDirectory) {
  const folders = {};
  let entries = [];
  try {
    entries = await readdir(decksDirectory, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  for (const entry of entries.filter((item) => item.isDirectory())) {
    folders[entry.name] = (await readdir(join(decksDirectory, entry.name), { withFileTypes: true }))
      .filter((item) => item.isFile())
      .map((item) => item.name);
  }
  return folders;
}

async function exists(path) {
  try {
    await readFile(path);
    return true;
  } catch {
    return false;
  }
}

async function readHeroes(path) {
  try {
    const list = JSON.parse(await readFile(path, "utf8"));
    return Object.fromEntries(list.filter((hero) => hero?.slug).map((hero) => [hero.slug, { name: hero.name, sidekick: hero.sidekick?.name ?? null }]));
  } catch {
    return {};
  }
}

async function readHeroSlugs(csvPath) {
  try {
    const text = await readFile(csvPath, "utf8");
    const [header, ...rows] = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
    const names = header.split(",").map((name) => name.replace(/"/g, "").trim());
    // Slugs never contain commas, so a plain split is safe. "Parent Slug" holds the card of a hero variant.
    const columns = ["Hero Slug", "Parent Slug"].map((name) => names.indexOf(name)).filter((column) => column >= 0);
    return [...new Set(rows.flatMap((row) => { const cells = row.split(","); return columns.map((column) => cells[column]?.replace(/"/g, "").trim().toLowerCase()); }).filter(Boolean))];
  } catch {
    return [];
  }
}

export async function runDeckSync({ root, quiet = false } = {}) {
  const base = root ?? join(dirname(fileURLToPath(import.meta.url)), "..");
  const output = join(base, "src", "data", "decks.json");
  let existing = {};
  try {
    existing = JSON.parse(await readFile(output, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw new Error(`src/data/decks.json is not valid JSON: ${error.message}`);
  }
  const { decks, log } = syncDecks({
    folders: await readFolders(join(base, "public", "decks")),
    existing,
    heroes: await readHeroes(join(base, "src", "data", "heroes.json")),
    heroSlugs: await readHeroSlugs(join(base, "public", "data", (await exists(join(base, "public", "data", "hero-variant-win-rates-unmatched.csv"))) ? "hero-variant-win-rates-unmatched.csv" : "hero-win-rates-unmatched.csv")),
  });
  const next = `${JSON.stringify(decks, null, 2)}\n`;
  let current = "";
  try {
    current = await readFile(output, "utf8");
  } catch {
    // first run
  }
  if (next !== current) {
    await mkdir(dirname(output), { recursive: true });
    await writeFile(output, next);
  }
  if (!quiet) {
    for (const line of log) console.log(`[decks] ${line}`);
    console.log(`[decks] ${Object.keys(decks).length} hero deck(s), ${Object.values(decks).reduce((n, d) => n + d.cards.length, 0)} card(s).`);
  }
  return { decks, log, changed: next !== current };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await runDeckSync();
