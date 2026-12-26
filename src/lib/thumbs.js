import thumbs from "@/data/thumbs.json";

// Small copies of the big pictures (made by scripts/make_thumbs.py). A picture without a small copy falls back to the original.
const BASE = import.meta.env.BASE_URL;
const has = (key, name) => thumbs[key]?.includes(name);

/** Hero art for lists and grids (320 px wide instead of ~760). */
export const cardBackThumb = (slug) => (has("cardBack", slug) ? `${BASE}card-back-thumbs/${slug}.jpg` : `${BASE}card-back-images/${slug}.jpg`);
/** Square hero avatar for small round or square icons (128 px). */
export const avatarSmall = (slug) => (has("avatars", slug) ? `${BASE}avatars-sm/${slug}.jpg` : `${BASE}avatars/${slug}.jpg`);
/** The full-size square hero avatar, for big round pictures. */
export const avatarFull = (slug) => `${BASE}avatars/${slug}.jpg`;
/** Map picture for small thumbnails (200 px wide instead of ~1300); `file` is the map's file name, such as "alamo.jpg". */
export const mapSmall = (file) => (has("maps", file) ? `${BASE}maps-sm/${file}` : `${BASE}maps/${file}`);
