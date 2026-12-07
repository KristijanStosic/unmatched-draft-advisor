import { matchup } from "./draftStrategy.js";

export function heroPoolMatchups(heroes, index, heroSlug, available, banned = []) {
  if (!heroes.some((hero) => hero.slug === heroSlug)) return [];
  const pool = new Set(available);
  const excluded = new Set(banned);
  const own = heroes.find((hero) => hero.slug === heroSlug);
  // A hero never plays against its own card: Triss is not rated against "Yennefer & Triss".
  const sameCard = (hero) => hero.slug === heroSlug || hero.slug === own.parent || hero.parent === heroSlug;
  return heroes
    .filter((hero) => !sameCard(hero) && pool.has(hero.slug) && !excluded.has(hero.slug))
    .map((opponent) => {
      const data = matchup(index, heroSlug, opponent.slug);
      return { opponent, rate: data?.rate ?? null, oppositeRate: data ? 100 - data.rate : null, games: data?.games ?? null };
    })
    .sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1) || a.opponent.name.localeCompare(b.opponent.name));
}

export function closeMatchups(heroes, index, heroSlug = "", minimumGames = 1) {
  const rows = [];
  for (let i = 0; i < heroes.length; i++) {
    for (let j = i + 1; j < heroes.length; j++) {
      const a = heroes[i],
        b = heroes[j];
      if (heroSlug && a.slug !== heroSlug && b.slug !== heroSlug) continue;
      const data = matchup(index, a.slug, b.slug);
      // Compare raw rates, not rounded display values. Each unordered pair appears once.
      if (
        !data ||
        data.games < minimumGames ||
        data.rate < 45 ||
        data.rate > 55
      )
        continue;
      rows.push({ a, b, ...data, oppositeRate: 100 - data.rate });
    }
  }
  return rows.sort(
    (a, b) =>
      Math.abs(a.rate - 50) - Math.abs(b.rate - 50) ||
      b.games - a.games ||
      a.a.name.localeCompare(b.a.name) ||
      a.b.name.localeCompare(b.b.name),
  );
}

// 2 vs 2: the four cross pairings (left hero vs right hero). Entries may be "" (not chosen).
export function teamMatchups(index, left, right) {
  const rows = [];
  for (const a of left) {
    for (const b of right) {
      if (!a || !b || a === b) continue;
      const data = matchup(index, a, b);
      rows.push({ a, b, games: data?.games ?? null, wins: data?.wins ?? null, rate: data?.rate ?? null });
    }
  }
  return rows;
}
