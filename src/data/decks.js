import RAW_DECKS from "./decks.json";
import { buildDecks } from "./deckModel.js";

export { ANY_OWNER, CARD_TYPES } from "./deckModel.js";

export const DECKS = buildDecks(RAW_DECKS);

export const trackedHeroSlugs = new Set(Object.keys(DECKS));
