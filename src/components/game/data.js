import heroData from "@/data/heroes.json";
import sets from "@/data/sets.json";
import matchupMaps from "@/data/matchupMaps.json";
import adventure from "@/data/adventure.json";

export const BASE = import.meta.env.BASE_URL;
export { heroData, sets, matchupMaps, adventure };

export const heroBySlug = new Map(heroData.map((h) => [h.slug, h]));
export const setById = new Map(sets.map((s) => [s.id, s]));
export const mapById = new Map(matchupMaps.map((m) => [m.id, m]));
export const villainByMap = new Map(adventure.villains.map((v) => [v.map, v]));

export const monthYear = (released) => {
  const [y, m] = released.split("-").map(Number);
  return new Date(y, m - 1).toLocaleString("en", { month: "short", year: "numeric" });
};
export const releasedOf = (id) => setById.get(id)?.released || "";
export const setNameOf = (id) => setById.get(id)?.name || id;

export const SIZE_LABEL = { small: ["Small maps", "1v1"], medium: ["Medium maps", "2–4 players"], large: ["Large maps", "2–5 players"] };

/* "Medusa & Harpies" -> "Medusa"; the sidekick is shown on its own line. */
export const heroTitle = (h) => (h.sidekick && h.name.includes(" & ") ? h.name.split(" & ")[0] : h.name);

// `color` in heroes.json is either a full CSS background ("linear-gradient(90deg, rgb(216, 56, 32) 0%, rgb(119, 31, 18) 100%)")
// used as it is, or a single color, from which a gradient is made.
export const heroBg = (c) =>
  /gradient\(/i.test(c || "")
    ? { backgroundImage: c }
    : { backgroundImage: `linear-gradient(105deg, ${c} 0%, ${c} 38%, color-mix(in srgb, ${c} 55%, #0a0a0b) 100%)` };

export const heroPath = (slug) => `/game/heroes/${slug}`;
export const mapPath = (id) => `/game/maps/${id}`;
export const setPath = (id) => `/game/sets/${id}`;
