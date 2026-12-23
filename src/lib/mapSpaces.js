// Spaces of every map: where each circle is, which spaces touch, which zones it belongs to, how far apart spaces are,
// and where the melee ("move") center and the ranged center are.
//
// Data: src/data/mapSpaces.json, one entry per map id:
//   s  picture size the coordinates belong to ("sm" 1337x742, "md" 1337x866, "lg" 1637x1131)
//   p  circle centers, flat [x1, y1, x2, y2, ...] for spaces 1, 2, 3 ... (every circle has radius SPACE_RADIUS)
//   z  zones: { zoneName: [space numbers] } (a circle split over two zones is in both)
//   e  connections [[a, b], ...] (both directions)      d  connections as { space: [neighbours] } for maps with one-way moves
//   ow spaces whose connections only lead away from them (one-way)   pa  passages: { space: [all spaces reachable in one move] }
//   c  zone colors { zoneName: "#rrggbb" }
//   st start spaces   m / g  melee center / ranged center spaces as published (the tests check that we compute the same)
// Space numbers are 1-based, exactly as on the map.
import data from "../data/mapSpaces.json" with { type: "json" };

export const SPACE_RADIUS = 63;
export const VIEW = { sm: [1337, 742], md: [1337, 866], lg: [1637, 1131] };

const cache = new Map();

/** Directed one-move connections: { space: Set(of spaces it can step to) }. */
function arcs(raw, count) {
  const adj = new Map(Array.from({ length: count }, (_, i) => [i + 1, new Set()]));
  const list = raw.d ? Object.entries(raw.d).map(([a, ns]) => [Number(a), ns]) : [];
  if (!raw.d) {
    for (const [a, b] of raw.e) {
      adj.get(a).add(b);
      adj.get(b).add(a);
    }
  }
  const lists = new Map(list);
  for (const [a, ns] of Object.entries(raw.pa || {})) lists.set(Number(a), ns); // a passage replaces the space's normal list
  const oneWay = new Set(raw.ow || []);
  if (raw.d || raw.pa) {
    const out = new Map(Array.from({ length: count }, (_, i) => [i + 1, new Set()]));
    const source = raw.d ? lists : new Map([...adj].map(([a, ns]) => [a, [...ns]]));
    for (const [a, ns] of lists) source.set(a, ns);
    for (const [a, ns] of source) {
      for (const b of ns) {
        out.get(a).add(b);
        if (!oneWay.has(a)) out.get(b).add(a);
      }
    }
    return out;
  }
  return adj;
}

function distancesFrom(adj, start) {
  const dist = new Map([[start, 0]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    for (const next of adj.get(queue[i])) {
      if (!dist.has(next)) {
        dist.set(next, dist.get(queue[i]) + 1);
        queue.push(next);
      }
    }
  }
  return dist;
}

/** Everything the map page needs about one map, or undefined when we have no data for it. */
export function mapSpaces(id) {
  if (cache.has(id)) return cache.get(id);
  const raw = data[id];
  if (!raw) return undefined;
  const count = raw.p.length / 2;
  const spaces = Array.from({ length: count }, (_, i) => ({ n: i + 1, x: raw.p[2 * i], y: raw.p[2 * i + 1], zones: [] }));
  for (const [zone, members] of Object.entries(raw.z)) for (const n of members) spaces[n - 1].zones.push(zone);

  const adj = arcs(raw, count);
  const dist = Array.from({ length: count }, (_, i) => distancesFrom(adj, i + 1)); // dist[from - 1].get(to)
  const steps = (from, to) => dist[from - 1].get(to) ?? Infinity;

  /** Moves needed before a ranged fighter on `from` can hit a figure on `to`: the way to the nearest space sharing a zone with it. */
  const ranged = (from, to) => {
    let best = Infinity;
    for (const zone of spaces[to - 1].zones) for (const u of raw.z[zone]) best = Math.min(best, steps(from, u));
    return best;
  };

  const far = spaces.map((s) => Math.max(...spaces.map((t) => steps(s.n, t.n))));
  const moveRadius = Math.min(...far);
  const reach = spaces.map((s) => Math.max(...Object.values(raw.z).map((members) => Math.min(...members.map((u) => steps(s.n, u))))));
  const rangedRadius = Math.min(...reach);
  const [width, height] = VIEW[raw.s];
  const result = {
    id,
    width,
    height,
    radius: SPACE_RADIUS,
    spaces,
    zones: raw.z,
    zoneColors: raw.c,
    starts: raw.st,
    steps,
    ranged,
    moveRadius,
    meleeCenter: spaces.filter((_, i) => far[i] === moveRadius).map((s) => s.n),
    rangedRadius,
    rangedCenter: spaces.filter((_, i) => reach[i] === rangedRadius).map((s) => s.n),
    published: { melee: raw.m, ranged: raw.g },
  };
  cache.set(id, result);
  return result;
}

/** Readable zone name: "green-light" -> "Green light", "zone3" -> "Zone 3" (a few typos in the source names are fixed). */
export function zoneLabel(name) {
  const fixed = { "brown-ligt": "brown light", biege: "beige", roze: "pink" }[name] ?? name;
  const text = fixed.replace(/^zone(\d+)$/, "zone $1").replace(/-/g, " ");
  return text[0].toUpperCase() + text.slice(1);
}

export const mapSpaceIds = () => Object.keys(data);
