import heroData from "@/data/heroes.json";

/* The colour of every hero comes from heroes.json (`color`: a CSS gradient or one colour). A variant uses the colour of its card. */
const COLORS = new Map(heroData.map((h) => [h.slug, h.color]));
const STOP = /rgba?\([^)]*\)|hsla?\([^)]*\)|#[0-9a-f]{3,8}\b/gi;

/**
 * {gradient, main, light}
 *   gradient: CSS background for rings and bars (left to right)
 *   main:     the first colour of it, for borders and badges
 *   light:    the same colour mixed with white, readable as text on dark backgrounds
 */
export function heroColor(hero, fallback = "#a1a1aa") {
  const raw = (hero && (COLORS.get(hero.slug) ?? COLORS.get(hero.parent))) || fallback;
  const stops = String(raw).match(STOP) ?? [];
  const main = stops[0] ?? raw;
  const gradient = /gradient\(/i.test(raw) ? raw : `linear-gradient(90deg, ${main} 0%, color-mix(in srgb, ${main} 55%, #0a0a0b) 100%)`;
  return { gradient, main, last: stops.at(-1) ?? main, light: `color-mix(in srgb, ${main} 45%, white)` };
}

/** Style of a bar in the colour of the hero (heroes.json `color`). */
export const heroBarStyle = (hero) => ({ backgroundImage: heroColor(hero).gradient });
