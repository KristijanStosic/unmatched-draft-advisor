/** Keeps the order of `list`, but moves every hero variant right below its parent ("Yennefer & Triss", then Triss, Yennefer). */
export function groupVariants(list) {
  const slugs = new Set(list.map((item) => item.slug));
  const children = new Map();
  for (const item of list) {
    if (item.parent && slugs.has(item.parent)) children.set(item.parent, [...(children.get(item.parent) || []), item]);
  }
  return list.flatMap((item) => (item.parent && slugs.has(item.parent) ? [] : [item, ...(children.get(item.slug) || [])]));
}

/** Variants are shown indented under their parent. */
export const heroLabel = (hero) => (hero.parent ? `↳ ${hero.name}` : hero.name);
