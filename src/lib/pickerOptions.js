// Options for ImagePicker: heroes (square avatar) and maps (small picture of the map).
import { avatarSmall, mapSmall } from "@/lib/thumbs";

export const heroImage = (hero) => avatarSmall(hero.slug);
export const mapImage = (map) => (map?.file ? mapSmall(map.file) : "");

/** `heroes`: [{ slug, name, parent?, image? }]. Variants get a "↳" in front of the name. */
export const heroPickerOptions = (heroes, placeholder = "— hero —") => [
  { value: "", label: placeholder },
  ...heroes.map((h) => ({ value: h.slug, label: h.parent ? `↳ ${h.name}` : h.name, image: heroImage(h), fallback: h.image })),
];
/** `maps`: [{ id, name, file }]. */
export const mapPickerOptions = (maps, placeholder = "— map —") => [
  { value: "", label: placeholder },
  ...maps.map((m) => ({ value: m.id, label: m.name, image: mapImage(m) })),
];
