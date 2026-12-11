// Roster generators for the tier draft (ported from unmatched-draft-scorer: generators.py and model.py).
// A generator gets a context and returns the roster, a list of hero slugs.

const CALIBRATION_DRAFTS = 500; // random rosters the Fair-enough generator measures first

/** `slots` different random heroes from `pool` (partial Fisher-Yates). */
export function sample(pool, slots, random = Math.random) {
  const copy = [...pool];
  for (let i = 0; i < slots; i++) {
    const j = i + Math.floor(random() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, slots);
}

/** Everything a generator needs: the pool, how many heroes to draw and fast matchup points between them. */
export function createContext(scorer, pool, slots, random = Math.random, mandatory = []) {
  const heroes = [...pool];
  const fixed = mandatory.filter((hero) => heroes.includes(hero)); // always in the roster
  const rest = heroes.filter((hero) => !fixed.includes(hero));
  const position = new Map(heroes.map((hero, i) => [hero, i]));
  const matrices = new Map(); // scoring -> points matrix
  const cache = new Map(); // anything a generator wants to compute once per context

  const pairMatrix = (value) =>
    heroes.map((a) => heroes.map((b) => {
      const found = a !== b && scorer.getWr(a, b);
      return found ? value(found.wr, found.games) : 0;
    }));

  const ctx = {
    scorer,
    slots,
    cache,
    randomRoster: () => [...fixed, ...sample(rest, slots - fixed.length, random)],
    /** Each hero's total points against the rest of the roster. */
    scores(roster, scoring = "tiers") {
      if (!matrices.has(scoring)) matrices.set(scoring, pairMatrix((wr, games) => scorer.matchupPoints(wr, games, scoring)));
      const matrix = matrices.get(scoring);
      const idx = roster.map((hero) => position.get(hero));
      return idx.map((i) => idx.reduce((sum, j) => sum + matrix[i][j], 0));
    },
    /** Sum of value(win rate, games) over every pair of the roster, each pair once; cached under `key`. */
    pairTotal(roster, key, value) {
      if (!cache.has(key)) cache.set(key, pairMatrix(value));
      const matrix = cache.get(key);
      const idx = roster.map((hero) => position.get(hero));
      let total = 0;
      for (let k = 0; k < idx.length; k++) for (let l = k + 1; l < idx.length; l++) total += matrix[idx[k]][idx[l]];
      return total;
    },
  };
  return ctx;
}

const spread = (ctx, roster, scoring) => {
  const pts = ctx.scores(roster, scoring);
  return Math.max(...pts) - Math.min(...pts);
};

/** The roster with the smallest gap between its highest and lowest scoring hero (stops early on a gap of 0). */
function leastSpread(ctx, attempts, scoring) {
  let best = null;
  let bestSpread = Infinity;
  for (let i = 0; i < attempts; i++) {
    const candidate = ctx.randomRoster();
    const gap = spread(ctx, candidate, scoring);
    if (gap < bestSpread) [best, bestSpread] = [candidate, gap];
    if (bestSpread === 0) break;
  }
  return best;
}

/** Of `attempts` random rosters, the one with the highest objective (the first on ties). */
function bestBy(ctx, attempts, objective) {
  let best = null;
  let bestValue = null;
  for (let i = 0; i < attempts; i++) {
    const candidate = ctx.randomRoster();
    const value = objective(candidate);
    if (bestValue === null || value > bestValue) [best, bestValue] = [candidate, value];
  }
  return best;
}

// scoring: 'tiers' (Sale's) or 'linear' (Komarica's); it also decides the tier split. Order = order shown to players.
export const GENERATORS = [
  {
    name: "Sale's generator",
    scoring: "tiers",
    description: "Tries 1,000 random drafts and keeps the most balanced one, judging each hero by win-rate tiers against the rest of the draft.",
    pick: (ctx) => leastSpread(ctx, ctx.scorer.settings.salesAttempts, "tiers"),
  },
  {
    name: "Komarica's generator",
    scoring: "linear",
    description: "Tries a handful of random drafts and keeps the second most balanced one, judging each hero by its win rates against the rest of the draft. Skipping the most balanced draft keeps the picks closer to random. Matchups with few games played count less.",
    pick(ctx) {
      const candidates = Array.from({ length: ctx.scorer.settings.komaricaAttempts }, () => ctx.randomRoster());
      const ranked = candidates.map((roster) => ({ roster, gap: spread(ctx, roster, "linear") })).sort((a, b) => a.gap - b.gap);
      return (ranked[1] ?? ranked[0]).roster;
    },
  },
  {
    name: "Fair-enough generator",
    scoring: "linear",
    description: "Draws random drafts until one is balanced enough — more balanced than most random drafts — and keeps that one. Every balanced-enough draft is equally likely, so picks stay close to random. Judges heroes like Komarica's generator.",
    pick(ctx) {
      const { fairPercent, fairMaxAttempts } = ctx.scorer.settings;
      const key = `fair cut ${fairPercent}`;
      if (!ctx.cache.has(key)) {
        const sampled = Array.from({ length: CALIBRATION_DRAFTS }, () => spread(ctx, ctx.randomRoster(), "linear")).sort((a, b) => a - b);
        ctx.cache.set(key, sampled[Math.min(Math.floor((1 - fairPercent / 100) * sampled.length), sampled.length - 1)]);
      }
      const cut = ctx.cache.get(key);
      let best = null;
      let bestSpread = Infinity;
      for (let i = 0; i < fairMaxAttempts; i++) {
        const candidate = ctx.randomRoster();
        const gap = spread(ctx, candidate, "linear");
        if (gap <= cut) return candidate;
        if (gap < bestSpread) [best, bestSpread] = [candidate, gap];
      }
      return best;
    },
  },
  {
    name: "MBMP generator",
    scoring: "linear",
    description: "Most balanced, most played: tries 200 random drafts and keeps the one with the most close matchups (40–60% win rate) that have been played a lot. Very close matchups (45–55%) count a little extra.",
    pick(ctx) {
      const { scorer } = ctx;
      const key = `mbmp ${scorer.settings.mbmpCoreBonus}`;
      return bestBy(ctx, scorer.settings.mbmpAttempts, (roster) => ctx.pairTotal(roster, key, scorer.mbmpValue));
    },
  },
  {
    name: "Land of Unknown",
    scoring: "linear",
    description: "Tries 200 random drafts and keeps the one whose heroes have played each other the least — matchups nobody knows much about.",
    pick: (ctx) => bestBy(ctx, ctx.scorer.settings.unknownAttempts, (roster) => -ctx.pairTotal(roster, "games", (_wr, games) => games || 0)),
  },
  {
    name: "Pure random",
    scoring: "linear",
    description: "Every hero is equally likely to be picked. Win rates are only used to split the draft into tiers.",
    pick: (ctx) => ctx.randomRoster(),
  },
];

/**
 * Draws `count` heroes from `pool` with the named generator. Returns { scored (best first), spread, scoring }.
 * Throws an Error with a message for the user when the input is not usable.
 */
export function generateRoster({ generator, count, pool, scorer, random = Math.random, mandatory = [] }) {
  const gen = GENERATORS.find((g) => g.name === generator);
  if (!gen) throw new Error("Unknown generator.");
  if (!Number.isInteger(count) || count < 2) throw new Error("Need at least 2 heroes.");
  const must = [...new Set(mandatory)];
  if (must.length > count) throw new Error(`Too many mandatory heroes: ${must.length} for ${count} places. Move some back to Include.`);
  const all = [...new Set([...must, ...pool])]; // the mandatory heroes are always drawn, the rest comes from the include list
  if (all.length < count) throw new Error(`Not enough heroes in the include and mandatory lists (need ${count}, have ${all.length}).`);
  const roster = gen.pick(createContext(scorer, all, count, random, must));
  if (!roster) throw new Error("Could not generate a roster. Try adjusting your settings.");
  const scored = scorer.scoreRoster(roster, gen.scoring);
  const points = scored.map((s) => s.points);
  return { scored, spread: Math.max(...points) - Math.min(...points), scoring: gen.scoring };
}

/** Names of n tiers, best first. */
export function tierLabels(n) {
  if (n === 2) return ["Upper Tier", "Lower Tier"];
  if (n === 3) return ["Upper Tier", "Middle Tier", "Lower Tier"];
  return Array.from({ length: n }, (_, i) => `Tier ${i + 1}`);
}

/**
 * Splits a roster (best first) into n tiers as evenly as possible, the higher tiers get the extra heroes.
 * Never more tiers than heroes. Heroes are alphabetical (so the order reveals nothing about strength),
 * or best first when byScore. Returns [{ label, heroes: [{ hero, points }] }].
 */
export function splitTiers(scored, n = 2, byScore = false, nameOf = (hero) => hero) {
  const count = Math.max(1, Math.min(n, scored.length));
  const base = Math.floor(scored.length / count);
  const extra = scored.length % count;
  const labels = tierLabels(count);
  let start = 0;
  return Array.from({ length: count }, (_, i) => {
    const size = base + (i < extra ? 1 : 0);
    const heroes = scored.slice(start, start + size);
    start += size;
    return {
      label: labels[i],
      heroes: byScore ? heroes : [...heroes].sort((a, b) => nameOf(a.hero).toLowerCase().localeCompare(nameOf(b.hero).toLowerCase())),
    };
  });
}

/** Picks `runs` rosters with a generator and adds every picked hero to `counts` (hero -> times picked). */
export function tallyRosters(generator, ctx, runs, counts) {
  for (let i = 0; i < runs; i++) for (const hero of generator.pick(ctx)) counts[hero] += 1;
}
