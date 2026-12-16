// Pure deck model (no JSON import, so Node tests can use it). decks.json is maintained
// by scripts/syncDecks.mjs, see README "Deck Tracker".
export const ANY_OWNER = "any";
export const CARD_TYPES = ["attack", "versatile", "defense", "scheme"];

export function buildDeck(slug, raw) {
  const folder = raw.folder ?? slug;
  const known = new Map();
  for (const { id, name } of raw.characters ?? []) known.set(id, name);
  // Order of the character filter: the hero first, then the sidekick(s) in the order listed
  // in "characters", and "Any" last. The hero is the character whose id equals the folder slug
  // (otherwise the first one listed).
  const listed = (raw.characters ?? []).map(({ id }) => id);
  const heroId = listed.includes(slug) ? slug : listed[0];
  const order = [heroId, ...listed.filter((id) => id !== heroId)].filter(Boolean);

  const cards = raw.cards.map((card) => {
    const owner = card.owner ?? ANY_OWNER;
    // Never lose a card because its owner is missing from "characters".
    if (owner !== ANY_OWNER && !known.has(owner)) {
      known.set(owner, owner.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
      order.push(owner);
    }
    return {
      id: card.id,
      title: card.name,
      type: card.type,
      copies: card.copies,
      value: card.type !== "scheme" && Number.isInteger(card.value) && card.value >= 0 ? card.value : null, // schemes never have a value
      owner,
      image: `decks/${encodeURIComponent(folder)}/${encodeURIComponent(card.file)}`,
    };
  });
  // Only characters that actually have cards are offered as filters, so a hero without a
  // sidekick has no sidekick chip, and "Any" is only shown when there are "any" cards.
  const used = new Set(cards.map(({ owner }) => owner));
  const characters = order.filter((id) => used.has(id)).map((id) => ({ id, name: known.get(id) }));
  if (used.has(ANY_OWNER)) characters.push({ id: ANY_OWNER, name: "Any" });
  return { cards, characters };
}

export function buildDecks(raw) {
  return Object.fromEntries(Object.entries(raw).map(([slug, deck]) => [slug, buildDeck(slug, deck)]));
}

/**
 * Order of two cards of the SAME type: highest value first (6 4 2 1 0), whoever the card belongs to.
 * Cards without a value (schemes, or not filled in yet) come after valued ones, alphabetically.
 */
export function compareDeckCards(a, b) {
  if (a.value !== b.value) {
    if (a.value === null) return 1;
    if (b.value === null) return -1;
    return b.value - a.value;
  }
  return a.title.localeCompare(b.title);
}
