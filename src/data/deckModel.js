// Pure deck model (no JSON import, so Node tests can use it). decks.json is maintained
// by scripts/syncDecks.mjs, see README "Deck Tracker".
export const ANY_OWNER = "any";
export const CARD_TYPES = ["attack", "versatile", "defense", "scheme"];

export function buildDeck(slug, raw) {
  const folder = raw.folder ?? slug;
  const known = new Map([[ANY_OWNER, "Any"]]);
  for (const { id, name } of raw.characters ?? []) known.set(id, name);

  const cards = raw.cards.map((card) => {
    const owner = card.owner ?? ANY_OWNER;
    // Never lose a card because its owner is missing from "characters".
    if (!known.has(owner)) known.set(owner, owner.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));
    return {
      id: card.id,
      title: card.name,
      type: card.type,
      copies: card.copies,
      value: Number.isInteger(card.value) && card.value >= 0 ? card.value : null,
      owner,
      image: `decks/${encodeURIComponent(folder)}/${encodeURIComponent(card.file)}`,
    };
  });
  return {
    cards,
    characters: [...known].map(([id, name]) => ({ id, name })),
  };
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
