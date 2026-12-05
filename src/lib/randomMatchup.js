import { matchup } from "./draftStrategy.js";

export const FAIR_MIN = 45;
export const FAIR_MAX = 55;
export const FAIR_MIN_GAMES = 4; // same threshold as matchupRating
// Start spaces follow turn order: team A moves 1st and 3rd, team B 2nd and 4th.
export const TEAM_SPOTS = { a: [1, 3], b: [2, 4] };

// sets: [{id,name,heroes:[slug]}]; available: Set/array of slugs that have data.
export function setsWithHeroes(sets, available) {
  const ok = new Set(available);
  return sets
    .map((set) => ({ ...set, heroes: set.heroes.filter((slug) => ok.has(slug)) }))
    .filter((set) => set.heroes.length > 0);
}

// Maps grouped by the set they belong to, in the order of sets.json: [{id,name,heroes:[mapId]}]
// (the "heroes" key keeps the same shape the set picker already uses for items).
export function mapGroups(sets, maps) {
  return sets
    .map((set) => ({ id: set.id, name: set.name, heroes: maps.filter((m) => m.setId === set.id).map((m) => m.id) }))
    .filter((g) => g.heroes.length > 0);
}

// Maps whose id is in the chosen ids.
export const chosenMaps = (maps, chosen) => maps.filter((m) => chosen.has(m.id));

// Unique heroes from the chosen slugs, in the order of the sets.
export function heroPool(sets, selected) {
  const chosen = new Set(selected);
  const seen = new Set();
  const pool = [];
  for (const set of sets) for (const slug of set.heroes) {
    if (chosen.has(slug) && !seen.has(slug)) { seen.add(slug); pool.push(slug); }
  }
  return pool;
}

export const isFair = (data) => Boolean(data) && data.games >= FAIR_MIN_GAMES && data.rate >= FAIR_MIN && data.rate <= FAIR_MAX;

const pickFrom = (list, random) => list[Math.floor(random() * list.length)];

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function fairPairs(pool, index) {
  const pairs = [];
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const data = matchup(index, pool[i], pool[j]);
    if (isFair(data)) pairs.push([pool[i], pool[j], data]);
  }
  return pairs;
}

// → { a, b, data } (data = hero A's result vs B, or null) or null when impossible.
export function pickOneVsOne(pool, index, { fair = false, random = Math.random } = {}) {
  if (pool.length < 2) return null;
  if (fair) {
    const pairs = fairPairs(pool, index);
    if (!pairs.length) return null;
    const [x, y, data] = pickFrom(pairs, random);
    return random() < 0.5 ? { a: x, b: y, data } : { a: y, b: x, data: matchup(index, y, x) };
  }
  const [a, b] = shuffle(pool, random);
  return { a, b, data: matchup(index, a, b) };
}

export function pickTwoVsTwo(pool, random = Math.random) {
  if (pool.length < 4) return null;
  const [a1, a2, b1, b2] = shuffle(pool, random);
  return { a: [a1, a2], b: [b1, b2] };
}

// Only maps that have every start space the mode needs.
// Adventure boards (McMinnville, Point Pleasant, ...) are normal maps here too.
export function mapsFor(maps, spotsNeeded) {
  return maps.filter((m) => m.spots.length >= spotsNeeded);
}

export function adventureMaps(maps) {
  return maps.filter((m) => m.adventure && m.villain && m.spots.length >= 4 && m.minionSpots?.length);
}

export function pickMatchupMap(maps, spotsNeeded, random = Math.random) {
  const usable = mapsFor(maps, spotsNeeded);
  return usable.length ? pickFrom(usable, random) : null;
}

// Heroes on the map: [{ n, slug, side }] for the chosen mode.
export function placements(match, mode) {
  if (mode === "1v1") return [{ n: 1, slug: match.a, side: "a" }, { n: 2, slug: match.b, side: "b" }];
  return [
    ...match.a.map((slug, i) => ({ n: TEAM_SPOTS.a[i], slug, side: "a" })),
    ...match.b.map((slug, i) => ({ n: TEAM_SPOTS.b[i], slug, side: "b" })),
  ].sort((x, y) => x.n - y.n);
}

export const MAX_PLAYERS = 4;

// Adventure: players' heroes on spaces 1..n, the villain always on space 5 and one
// minion per player on a random space next to the villain.
// → { map, heroes:[slug], villain, minions:[{...minion, x, y}] } or null.
export function pickAdventure({ pool, players, villains, minions, maps, random = Math.random }) {
  // Every villain has its own board (villain.map): the board decides who the villain is.
  const usable = adventureMaps(maps).filter((m) => villains.some((v) => v.map === m.id));
  if (!usable.length || !villains.length || players < 1 || players > MAX_PLAYERS) return null;
  if (pool.length < players || minions.length < players) return null;
  const map = pickFrom(usable, random);
  if (map.minionSpots.length < players) return null;
  const heroes = shuffle(pool, random).slice(0, players);
  const villain = villains.find((v) => v.map === map.id);
  const spots = shuffle(map.minionSpots, random).slice(0, players);
  const picked = shuffle(minions, random).slice(0, players).map((m, i) => ({ ...m, x: spots[i].x, y: spots[i].y }));
  return { map, heroes, villain, minions: picked };
}
